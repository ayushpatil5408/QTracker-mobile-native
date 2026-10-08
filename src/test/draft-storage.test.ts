import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  saveDraft,
  getDraft,
  getLatestDraft,
  listDrafts,
  deleteDraft,
  clearUserDrafts,
  isValidDraft,
  DRAFT_DB_NAME,
} from '@/lib/draftStorage';
import type { StudySessionDraft } from '@/types/draft';

describe('Phase 7.1: IndexedDB Draft Storage & Security Boundary', () => {
  const USER_A = 'usr_00000000-0000-0000-0000-00000000000a';
  const USER_B = 'usr_00000000-0000-0000-0000-00000000000b';

  beforeEach(async () => {
    // Reset database between tests
    const dbs = await indexedDB.databases();
    for (const dbInfo of dbs) {
      if (dbInfo.name === DRAFT_DB_NAME) {
        indexedDB.deleteDatabase(DRAFT_DB_NAME);
      }
    }
  });

  describe('1. Draft Creation & Persistence', () => {
    it('creates a new valid study session draft with deterministic fields and timestamps', async () => {
      const draftInput = {
        studyDate: '2026-10-07',
        subjectId: 'sub_pathology',
        examId: 'exam_neet_pg',
        durationMinutes: 45,
        targetQuestions: 50,
        correctQuestions: 35,
        wrongQuestions: 10,
        skippedQuestions: 5,
        notes: 'High-yield pathology questions review',
      };

      const saved = await saveDraft(draftInput, USER_A);

      expect(saved.id).toBeDefined();
      expect(saved.id).toContain('draft_');
      expect(saved.userId).toBe(USER_A);
      expect(saved.studyDate).toBe('2026-10-07');
      expect(saved.subjectId).toBe('sub_pathology');
      expect(saved.examId).toBe('exam_neet_pg');
      expect(saved.durationMinutes).toBe(45);
      expect(saved.targetQuestions).toBe(50);
      expect(saved.correctQuestions).toBe(35);
      expect(saved.wrongQuestions).toBe(10);
      expect(saved.skippedQuestions).toBe(5);
      expect(saved.notes).toBe('High-yield pathology questions review');
      expect(saved.status).toBe('draft');
      expect(saved.createdAt).toBeDefined();
      expect(saved.updatedAt).toBeDefined();
    });

    it('creates a valid draft when optional fields are null or empty', async () => {
      const draftInput = {
        studyDate: '2026-10-07',
        subjectId: 'sub_anatomy',
        examId: null,
        durationMinutes: 60,
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: '',
      };

      const saved = await saveDraft(draftInput, USER_A);

      expect(saved.userId).toBe(USER_A);
      expect(saved.examId).toBeNull();
      expect(saved.targetQuestions).toBeNull();
      expect(saved.correctQuestions).toBeNull();
      expect(saved.wrongQuestions).toBeNull();
      expect(saved.skippedQuestions).toBeNull();
      expect(saved.notes).toBe('');
      expect(isValidDraft(saved)).toBe(true);
    });
  });

  describe('2. Draft Updates', () => {
    it('updates an existing draft preserving its id and createdAt while updating updatedAt', async () => {
      const created = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_biochem',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Initial draft note',
        },
        USER_A
      );

      // Brief pause to ensure distinct timestamp
      await new Promise((r) => setTimeout(r, 20));

      const updated = await saveDraft(
        {
          id: created.id,
          studyDate: '2026-10-07',
          subjectId: 'sub_biochem',
          examId: 'exam_usmle',
          durationMinutes: 60,
          targetQuestions: 40,
          correctQuestions: 30,
          wrongQuestions: 10,
          skippedQuestions: 0,
          notes: 'Updated comprehensive notes',
        },
        USER_A
      );

      expect(updated.id).toBe(created.id);
      expect(updated.createdAt).toBe(created.createdAt);
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(created.updatedAt).getTime()
      );
      expect(updated.durationMinutes).toBe(60);
      expect(updated.examId).toBe('exam_usmle');
      expect(updated.notes).toBe('Updated comprehensive notes');
    });
  });

  describe('3. Draft Retrieval & Listing', () => {
    it('retrieves an existing draft by ID', async () => {
      const created = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pharma',
          examId: null,
          durationMinutes: 50,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Pharma drug classes',
        },
        USER_A
      );

      const retrieved = await getDraft(created.id, USER_A);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.id).toBe(created.id);
      expect(retrieved?.notes).toBe('Pharma drug classes');
    });

    it('returns null when draft ID does not exist', async () => {
      const result = await getDraft('non_existent_draft_id', USER_A);
      expect(result).toBeNull();
    });

    it('lists all drafts for a user ordered by updatedAt descending', async () => {
      const draft1 = await saveDraft(
        {
          studyDate: '2026-10-05',
          subjectId: 'sub_1',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'First draft',
        },
        USER_A
      );

      await new Promise((r) => setTimeout(r, 20));

      const draft2 = await saveDraft(
        {
          studyDate: '2026-10-06',
          subjectId: 'sub_2',
          examId: null,
          durationMinutes: 45,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Second draft',
        },
        USER_A
      );

      const drafts = await listDrafts(USER_A);
      expect(drafts).toHaveLength(2);
      expect(drafts[0]?.id).toBe(draft2.id); // newest first
      expect(drafts[1]?.id).toBe(draft1.id);
    });

    it('retrieves the latest draft via getLatestDraft', async () => {
      await saveDraft(
        {
          studyDate: '2026-10-05',
          subjectId: 'sub_1',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Older draft',
        },
        USER_A
      );

      await new Promise((r) => setTimeout(r, 20));

      const newer = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_2',
          examId: null,
          durationMinutes: 90,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Newest draft',
        },
        USER_A
      );

      const latest = await getLatestDraft(USER_A);
      expect(latest?.id).toBe(newer.id);
      expect(latest?.notes).toBe('Newest draft');
    });
  });

  describe('4. Draft Deletion & Clearing', () => {
    it('deletes an existing draft by ID', async () => {
      const created = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_forensic',
          examId: null,
          durationMinutes: 40,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Toxicology draft',
        },
        USER_A
      );

      const deleteResult = await deleteDraft(created.id, USER_A);
      expect(deleteResult).toBe(true);

      const retrieved = await getDraft(created.id, USER_A);
      expect(retrieved).toBeNull();
    });

    it('returns false when attempting to delete a non-existent draft', async () => {
      const deleteResult = await deleteDraft('missing_draft_id', USER_A);
      expect(deleteResult).toBe(false);
    });

    it('clears all drafts belonging to a specific user', async () => {
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_1',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Draft 1',
        },
        USER_A
      );

      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_2',
          examId: null,
          durationMinutes: 45,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'Draft 2',
        },
        USER_A
      );

      const count = await clearUserDrafts(USER_A);
      expect(count).toBe(2);

      const remaining = await listDrafts(USER_A);
      expect(remaining).toHaveLength(0);
    });
  });

  describe('5. Schema Validation & Corrupted Data Handling', () => {
    it('validates a well-formed draft correctly', () => {
      const sampleDraft: StudySessionDraft = {
        id: 'draft_123',
        userId: USER_A,
        studyDate: '2026-10-07',
        subjectId: 'sub_1',
        examId: null,
        durationMinutes: 60,
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: '',
        status: 'draft',
        createdAt: '2026-10-07T10:00:00Z',
        updatedAt: '2026-10-07T10:00:00Z',
      };

      expect(isValidDraft(sampleDraft)).toBe(true);
    });

    it('rejects corrupted or incomplete draft objects', () => {
      expect(isValidDraft(null)).toBe(false);
      expect(isValidDraft({})).toBe(false);
      expect(isValidDraft({ id: '123' })).toBe(false);
      // missing status
      expect(
        isValidDraft({
          id: 'draft_1',
          userId: USER_A,
          studyDate: '2026-10-07',
          subjectId: 'sub_1',
          durationMinutes: 60,
          notes: '',
        })
      ).toBe(false);
    });
  });

  describe('6. Security & Multi-User Isolation Boundary', () => {
    it('prevents anonymous users from creating drafts', async () => {
      await expect(
        saveDraft(
          {
            studyDate: '2026-10-07',
            subjectId: 'sub_1',
            examId: null,
            durationMinutes: 60,
            targetQuestions: null,
            correctQuestions: null,
            wrongQuestions: null,
            skippedQuestions: null,
            notes: '',
          },
          '' // Empty userId
        )
      ).rejects.toThrow(/Anonymous users cannot create academic drafts/i);
    });

    it('rejects attempt to save a draft on behalf of a different user', async () => {
      await expect(
        saveDraft(
          {
            id: 'draft_fake',
            userId: USER_B, // Mismatched userId in payload
            studyDate: '2026-10-07',
            subjectId: 'sub_1',
            examId: null,
            durationMinutes: 60,
            targetQuestions: null,
            correctQuestions: null,
            wrongQuestions: null,
            skippedQuestions: null,
            notes: '',
          },
          USER_A // Authenticated user is User A
        )
      ).rejects.toThrow(/User boundary violation/i);
    });

    it('guarantees User A cannot retrieve User B drafts', async () => {
      const userBDraft = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_pediatrics',
          examId: null,
          durationMinutes: 45,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User B private notes',
        },
        USER_B
      );

      // User A attempts to read User B's draft
      const leakAttempt = await getDraft(userBDraft.id, USER_A);
      expect(leakAttempt).toBeNull();
    });

    it('guarantees User A cannot delete User B drafts', async () => {
      const userBDraft = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_surgery',
          examId: null,
          durationMinutes: 60,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User B surgery draft',
        },
        USER_B
      );

      // User A attempts to delete User B's draft
      const deleteAttempt = await deleteDraft(userBDraft.id, USER_A);
      expect(deleteAttempt).toBe(false);

      // Verify draft is still present for User B
      const stillThere = await getDraft(userBDraft.id, USER_B);
      expect(stillThere).not.toBeNull();
    });

    it('strictly isolates draft listings between User A and User B', async () => {
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_a1',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User A draft',
        },
        USER_A
      );

      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_b1',
          examId: null,
          durationMinutes: 40,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User B draft',
        },
        USER_B
      );

      const userADrafts = await listDrafts(USER_A);
      const userBDrafts = await listDrafts(USER_B);

      expect(userADrafts).toHaveLength(1);
      expect(userADrafts[0]?.notes).toBe('User A draft');

      expect(userBDrafts).toHaveLength(1);
      expect(userBDrafts[0]?.notes).toBe('User B draft');
    });

    it('clearing User A drafts does not touch User B drafts', async () => {
      await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_a',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User A',
        },
        USER_A
      );

      const userBDraft = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_b',
          examId: null,
          durationMinutes: 30,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
          notes: 'User B',
        },
        USER_B
      );

      await clearUserDrafts(USER_A);

      expect(await listDrafts(USER_A)).toHaveLength(0);
      const userBRemaining = await listDrafts(USER_B);
      expect(userBRemaining).toHaveLength(1);
      expect(userBRemaining[0]?.id).toBe(userBDraft.id);
    });
  });
});
