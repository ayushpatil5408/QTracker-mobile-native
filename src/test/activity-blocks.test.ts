import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { MIGRATIONS, runMigrations } from '@/db/migrations';
import { clearRepositoryCache } from '@/data/repositories';
import {
  createSubject,
  createStudySession,
  updateStudySession,
  getStudySession,
} from '@/services';
import { saveDraft, getDraft, listDrafts } from '@/lib/draftStorage';

describe('Multi-Purpose Activity Blocks & Migration v3 (Step 1)', () => {
  let db: SqlJsMemoryAdapter;

  beforeEach(async () => {
    clearRepositoryCache();
    db = await SqlJsMemoryAdapter.create();
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('migrates v2 rows with every legacy activity_type, counts-on-non-question, and unknown type idempotently', async () => {
    // Run only v1 and v2 first
    await runMigrations(db, MIGRATIONS.slice(0, 2));
    const now = new Date().toISOString();
    await db.execute(
      'INSERT INTO subjects (id, name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['sub-1', 'Physics', 'active', now, now]
    );

    const fixtures: Array<{
      id: string;
      activity_type: string;
      activity_label: string | null;
      duration: number;
      target: number | null;
      correct: number | null;
    }> = [
      { id: 's-qs', activity_type: 'question_solving', activity_label: null, duration: 45, target: 30, correct: 25 },
      { id: 's-vl', activity_type: 'video_lecture', activity_label: null, duration: 60, target: null, correct: null },
      { id: 's-nm', activity_type: 'note_making', activity_label: null, duration: 35, target: null, correct: null },
      { id: 's-rv', activity_type: 'revision', activity_label: null, duration: 40, target: null, correct: null },
      { id: 's-rd', activity_type: 'reading', activity_label: null, duration: 25, target: null, correct: null },
      { id: 's-mt', activity_type: 'mock_test', activity_label: null, duration: 180, target: 100, correct: 80 },
      { id: 's-ot', activity_type: 'other', activity_label: 'Flashcards', duration: 20, target: null, correct: null },
      // Row with question counts even though activity_type was video_lecture -> must become mcq!
      { id: 's-counts-vl', activity_type: 'video_lecture', activity_label: null, duration: 50, target: 15, correct: 12 },
      // Unknown legacy activity_type -> must become custom preserving label/fallback
      { id: 's-unk', activity_type: 'audio_podcast', activity_label: null, duration: 30, target: null, correct: null },
    ];

    for (const f of fixtures) {
      await db.execute(
        `INSERT INTO study_sessions (
          id, subject_id, exam_id, activity_type, activity_label, study_date, duration_minutes,
          target_questions, correct_questions, wrong_questions, skipped_questions,
          notes, created_at, updated_at
        ) VALUES (?, ?, NULL, ?, ?, '2026-12-01', ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
        [f.id, 'sub-1', f.activity_type, f.activity_label, f.duration, f.target, f.correct, now, now]
      );
    }

    // Run v3 migration
    const vAfter = await runMigrations(db, MIGRATIONS);
    expect(vAfter).toBe(3);

    // Run again to verify idempotency
    const vAgain = await runMigrations(db, MIGRATIONS);
    expect(vAgain).toBe(3);

    const rows = await db.query<{ id: string; activity_blocks: string; activity_type: string; activity_label: string | null }>(
      'SELECT id, activity_blocks, activity_type, activity_label FROM study_sessions'
    );
    const byId = new Map(rows.map((r) => [r.id, r]));

    expect(JSON.parse(byId.get('s-qs')!.activity_blocks)).toEqual([
      { id: 'mig-s-qs', purpose: 'mcq', minutes: 45 },
    ]);
    expect(JSON.parse(byId.get('s-vl')!.activity_blocks)).toEqual([
      { id: 'mig-s-vl', purpose: 'video', minutes: 60 },
    ]);
    expect(JSON.parse(byId.get('s-nm')!.activity_blocks)).toEqual([
      { id: 'mig-s-nm', purpose: 'notes', minutes: 35 },
    ]);
    expect(JSON.parse(byId.get('s-rv')!.activity_blocks)).toEqual([
      { id: 'mig-s-rv', purpose: 'revision', minutes: 40 },
    ]);
    expect(JSON.parse(byId.get('s-rd')!.activity_blocks)).toEqual([
      { id: 'mig-s-rd', purpose: 'custom', customLabel: 'reading', minutes: 25 },
    ]);
    expect(JSON.parse(byId.get('s-mt')!.activity_blocks)).toEqual([
      { id: 'mig-s-mt', purpose: 'mcq', minutes: 180 },
    ]);
    expect(JSON.parse(byId.get('s-ot')!.activity_blocks)).toEqual([
      { id: 'mig-s-ot', purpose: 'custom', customLabel: 'Flashcards', minutes: 20 },
    ]);
    expect(JSON.parse(byId.get('s-counts-vl')!.activity_blocks)).toEqual([
      { id: 'mig-s-counts-vl', purpose: 'mcq', minutes: 50 },
    ]);
    expect(JSON.parse(byId.get('s-unk')!.activity_blocks)).toEqual([
      { id: 'mig-s-unk', purpose: 'custom', customLabel: 'audio_podcast', minutes: 30 },
    ]);
  });

  it('validates blocks, syncs legacy activity_type from largest block, and supports multi-block CRUD + drafts', async () => {
    await setDatabaseForTesting(db);
    const sub = await createSubject({ name: 'Chemistry' });

    // Rejects > 10 blocks
    const eleven = Array.from({ length: 11 }, (_, i) => ({
      id: `b-${i}`,
      purpose: 'video' as const,
      minutes: 10,
    }));
    const tooMany = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 110,
      activityBlocks: eleven,
    });
    expect(tooMany.error).toMatch(/10 activity blocks/i);

    // Rejects minutes <= 0
    const zeroMin = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 0,
      activityBlocks: [{ id: 'b1', purpose: 'notes', minutes: 0 }],
    });
    expect(zeroMin.error).toMatch(/greater than zero/i);

    // Rejects custom without label or > 40 chars
    const noLabel = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 30,
      activityBlocks: [{ id: 'b1', purpose: 'custom', customLabel: '   ', minutes: 30 }],
    });
    expect(noLabel.error).toMatch(/require a label/i);

    const longLabel = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 30,
      activityBlocks: [{ id: 'b1', purpose: 'custom', customLabel: 'A'.repeat(41), minutes: 30 }],
    });
    expect(longLabel.error).toMatch(/40 characters/i);

    // Rejects question counts when no MCQ block exists
    const countsNoMcq = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 45,
      activityBlocks: [{ id: 'b1', purpose: 'video', minutes: 45 }],
      correctQuestions: 10,
    });
    expect(countsNoMcq.error).toMatch(/MCQ block/i);

    // Rejects durationMinutes mismatch against sum of activityBlocks
    const mismatch = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 60,
      activityBlocks: [
        { id: 'b1', purpose: 'video', minutes: 60 },
        { id: 'b2', purpose: 'mcq', minutes: 30 },
      ],
    });
    expect(mismatch.error).toMatch(/does not match the sum of activity blocks/i);

    // Valid multi-block session: 60m video + 30m mcq -> duration=90, legacy activityType='video_lecture' (largest block)
    const created = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 90,
      activityBlocks: [
        { id: 'b1', purpose: 'video', minutes: 60 },
        { id: 'b2', purpose: 'mcq', minutes: 30 },
      ],
      targetQuestions: 20,
      correctQuestions: 15,
      wrongQuestions: 5,
    });
    expect(created.error).toBeNull();
    expect(created.data?.durationMinutes).toBe(90);
    expect(created.data?.activityType).toBe('video_lecture');
    expect(created.data?.activityBlocks).toHaveLength(2);

    // Update blocks so custom block (75m) is largest -> legacy activityType='other', activityLabel='Lab'
    const updated = await updateStudySession(created.data!.id, {
      activityBlocks: [
        { id: 'b1', purpose: 'mcq', minutes: 25 },
        { id: 'b2', purpose: 'custom', customLabel: 'Lab', minutes: 75 },
      ],
    });
    expect(updated.error).toBeNull();
    expect(updated.data?.durationMinutes).toBe(100);
    expect(updated.data?.activityType).toBe('other');
    expect(updated.data?.activityLabel).toBe('Lab');

    const fetched = await getStudySession(created.data!.id);
    expect(fetched.data?.activityBlocks).toHaveLength(2);

    // Drafts persist activityBlocks too
    const draft = await saveDraft({
      studyDate: '2026-12-10',
      subjectId: sub.data!.id,
      durationMinutes: 50,
      activityBlocks: [
        { id: 'd1', purpose: 'notes', minutes: 20 },
        { id: 'd2', purpose: 'revision', minutes: 30 },
      ],
    });
    const loadedDraft = await getDraft(draft.id);
    expect(loadedDraft?.durationMinutes).toBe(50);
    expect(loadedDraft?.activityBlocks).toHaveLength(2);
    expect(loadedDraft?.activityType).toBe('revision');
  });

  it('falls back cleanly when activity_blocks contains corrupt JSON and migrates legacy drafts', async () => {
    await runMigrations(db, MIGRATIONS.slice(0, 2));
    const now = new Date().toISOString();
    await db.execute(
      'INSERT INTO subjects (id, name, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      ['sub-1', 'Biology', 'active', now, now]
    );
    await db.execute(
      `INSERT INTO session_drafts (
        id, subject_id, exam_id, activity_type, activity_label, study_date, duration_minutes,
        notes, created_at, updated_at
      ) VALUES (?, ?, NULL, 'note_making', NULL, '2026-12-09', 40, 'Draft note', ?, ?)`,
      ['draft-legacy', 'sub-1', now, now]
    );

    await runMigrations(db, MIGRATIONS);
    await setDatabaseForTesting(db);

    const drafts = await listDrafts();
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.activityBlocks).toEqual([
      { id: 'mig-draft-draft-legacy', purpose: 'notes', minutes: 40 },
    ]);

    // Corrupt JSON in study_sessions.activity_blocks and session_drafts.activity_blocks
    await db.execute(
      `INSERT INTO study_sessions (
        id, subject_id, exam_id, activity_type, activity_label, activity_blocks,
        study_date, duration_minutes, notes, created_at, updated_at
      ) VALUES (?, ?, NULL, 'video_lecture', NULL, '{corrupt json', '2026-12-09', 55, NULL, ?, ?)`,
      ['sess-corrupt', 'sub-1', now, now]
    );
    await db.execute(
      `UPDATE session_drafts SET activity_blocks = 'not-an-array' WHERE id = ?`,
      ['draft-legacy']
    );

    const sessionRes = await getStudySession('sess-corrupt');
    expect(sessionRes.error).toBeNull();
    expect(sessionRes.data?.activityBlocks).toEqual([
      { id: 'fallback-sess-corrupt', purpose: 'video', minutes: 55 },
    ]);

    const draftAfter = await getDraft('draft-legacy');
    expect(draftAfter?.activityBlocks).toBeUndefined();
    expect(draftAfter?.durationMinutes).toBe(40);
  });

  it('allows drafts with 0-minute blocks, empty custom labels, and duration/sum mismatches', async () => {
    await setDatabaseForTesting(db);
    const sub = await createSubject({ name: 'Physics' });

    const draft = await saveDraft({
      studyDate: '2026-12-10',
      subjectId: sub.data!.id,
      durationMinutes: 99, // intentionally mismatched against 0 + 15 = 15
      activityBlocks: [
        { id: 'd-zero', purpose: 'video', minutes: 0 },
        { id: 'd-empty-custom', purpose: 'custom', customLabel: '', minutes: 15 },
      ],
    });

    const reloaded = await getDraft(draft.id);
    expect(reloaded).not.toBeNull();
    expect(reloaded?.durationMinutes).toBe(99);
    expect(reloaded?.activityBlocks).toHaveLength(2);
    expect(reloaded?.activityBlocks?.[0]?.minutes).toBe(0);
    expect(reloaded?.activityBlocks?.[1]?.customLabel).toBe('');
  });
});
