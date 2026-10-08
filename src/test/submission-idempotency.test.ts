import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createStudySession,
  isClientSubmissionIdUniqueViolation,
  STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX,
} from '@/services/studySessions';
import { supabase } from '@/lib/supabase';
import {
  generateClientSubmissionId,
  saveDraft,
  markDraftPendingSubmission,
} from '@/lib/draftStorage';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn(),
    },
  },
  isSupabaseConfigured: vi.fn(() => true),
}));

describe('Phase 7.2: Server-Side Idempotency & Reconciliation Engine', () => {
  const USER_A = 'usr_00000000-0000-0000-0000-000000000001';
  const USER_B = 'usr_00000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Precision check: isClientSubmissionIdUniqueViolation', () => {
    it('identifies standard PostgreSQL 23505 unique error with index constraint', () => {
      const error = {
        code: '23505',
        constraint: STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX,
        message: 'duplicate key value violates unique constraint "idx_study_sessions_user_client_submission_id"',
        details: 'Key (user_id, client_submission_id)=(usr_1, sub_123) already exists.',
      };
      expect(isClientSubmissionIdUniqueViolation(error)).toBe(true);
    });

    it('identifies 23505 when constraint is in message or details', () => {
      const errorWithMessage = {
        code: '23505',
        message: 'duplicate key violates idx_study_sessions_user_client_submission_id',
      };
      expect(isClientSubmissionIdUniqueViolation(errorWithMessage)).toBe(true);

      const errorWithDetails = {
        code: '23505',
        details: 'Key (client_submission_id)=(sub_456) already exists.',
      };
      expect(isClientSubmissionIdUniqueViolation(errorWithDetails)).toBe(true);
    });

    it('identifies 23505 when message string includes 23505 and client_submission_id', () => {
      const error = {
        message: 'Error 23505: duplicate key client_submission_id',
      };
      expect(isClientSubmissionIdUniqueViolation(error)).toBe(true);
    });

    it('rejects unrelated 23505 unique constraint violations (e.g. primary key)', () => {
      const error = {
        code: '23505',
        constraint: 'study_sessions_pkey',
        message: 'duplicate key value violates unique constraint "study_sessions_pkey"',
        details: 'Key (id)=(sess_123) already exists.',
      };
      expect(isClientSubmissionIdUniqueViolation(error)).toBe(false);
    });

    it('rejects other non-23505 PostgreSQL errors', () => {
      expect(isClientSubmissionIdUniqueViolation({ code: '23503', message: 'foreign_key_violation' })).toBe(false);
      expect(isClientSubmissionIdUniqueViolation({ code: '42P01', message: 'undefined_table' })).toBe(false);
      expect(isClientSubmissionIdUniqueViolation(null)).toBe(false);
      expect(isClientSubmissionIdUniqueViolation(undefined)).toBe(false);
      expect(isClientSubmissionIdUniqueViolation('raw string error')).toBe(false);
    });
  });

  describe('2. Stable Submission ID Generation & Preservation', () => {
    it('generates a stable collision-resistant identifier prefixed with user id', () => {
      const id1 = generateClientSubmissionId(USER_A);
      const id2 = generateClientSubmissionId(USER_A);

      expect(id1).toContain(`sub_${USER_A.substring(0, 8)}`);
      expect(id2).toContain(`sub_${USER_A.substring(0, 8)}`);
      expect(id1).not.toBe(id2);
    });

    it('preserves clientSubmissionId across draft saves and retries without regenerating', async () => {
      const draft = await saveDraft(
        {
          studyDate: '2026-10-07',
          subjectId: 'sub_cardio',
          examId: null,
          durationMinutes: 60,
          notes: 'Cardiology study session',
        },
        USER_A
      );

      // Transition to pending_submission
      const pending = await markDraftPendingSubmission(draft.id, USER_A);
      const assignedId = pending.clientSubmissionId;
      expect(assignedId).toBeDefined();
      expect(pending.status).toBe('pending_submission');

      // Subsequent update simulates retry attempt with modifications or resaves
      const resaved = await saveDraft(
        {
          id: pending.id,
          studyDate: pending.studyDate,
          subjectId: pending.subjectId,
          examId: pending.examId,
          durationMinutes: pending.durationMinutes,
          notes: 'Updated notes during offline retry',
        },
        USER_A
      );

      // Stable idempotency ID must be preserved
      expect(resaved.clientSubmissionId).toBe(assignedId);
    });
  });

  describe('3. Canonical Insert & Response-Loss Reconciliation', () => {
    it('inserts session with client_submission_id on normal network success', async () => {
      const submissionId = generateClientSubmissionId(USER_A);
      const mockRow = {
        id: 'sess_persisted_1',
        user_id: USER_A,
        subject_id: 'sub_1',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 45,
        target_questions: 30,
        correct_questions: 25,
        wrong_questions: 5,
        skipped_questions: 0,
        notes: 'First attempt',
        client_submission_id: submissionId,
        created_at: '2026-10-07T10:00:00Z',
        updated_at: '2026-10-07T10:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });

      vi.mocked(supabase.from).mockReturnValue({
        insert: mockInsert,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await createStudySession(
        {
          subjectId: 'sub_1',
          studyDate: '2026-10-07',
          durationMinutes: 45,
          targetQuestions: 30,
          correctQuestions: 25,
          wrongQuestions: 5,
          skippedQuestions: 0,
          notes: 'First attempt',
          clientSubmissionId: submissionId,
        },
        USER_A
      );

      expect(result.error).toBeNull();
      expect(result.data?.id).toBe('sess_persisted_1');
      expect(result.data?.clientSubmissionId).toBe(submissionId);
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: USER_A,
          client_submission_id: submissionId,
        })
      );
    });

    it('reconciles existing session when retry encounters 23505 unique violation (response-loss scenario)', async () => {
      const submissionId = generateClientSubmissionId(USER_A);
      const existingCommittedRow = {
        id: 'sess_originally_committed',
        user_id: USER_A,
        subject_id: 'sub_1',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 60,
        target_questions: 40,
        correct_questions: 35,
        wrong_questions: 5,
        skipped_questions: 0,
        notes: 'Committed earlier before network drop',
        client_submission_id: submissionId,
        created_at: '2026-10-07T09:00:00Z',
        updated_at: '2026-10-07T09:00:00Z',
      };

      // 1. Insert fails with 23505 unique violation
      const uniqueViolationError = {
        code: '23505',
        constraint: STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX,
        message: 'duplicate key value violates unique constraint "idx_study_sessions_user_client_submission_id"',
        details: `Key (user_id, client_submission_id)=(${USER_A}, ${submissionId}) already exists.`,
      };

      const mockInsertSingle = vi.fn().mockResolvedValue({
        data: null,
        error: uniqueViolationError,
      });
      const mockInsertSelect = vi.fn().mockReturnValue({ single: mockInsertSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockInsertSelect });

      // 2. Fetch existing session succeeds
      const mockFetchSingle = vi.fn().mockResolvedValue({
        data: existingCommittedRow,
        error: null,
      });
      const mockEqSubmission = vi.fn().mockReturnValue({ single: mockFetchSingle });
      const mockEqUser = vi.fn().mockReturnValue({ eq: mockEqSubmission });
      const mockFetchSelect = vi.fn().mockReturnValue({ eq: mockEqUser });

      vi.mocked(supabase.from).mockImplementation((table: string) => {
        if (table === 'study_sessions') {
          return {
            insert: mockInsert,
            select: mockFetchSelect,
          } as unknown as ReturnType<typeof supabase.from>;
        }
        return {} as unknown as ReturnType<typeof supabase.from>;
      });

      const retryResult = await createStudySession(
        {
          subjectId: 'sub_1',
          studyDate: '2026-10-07',
          durationMinutes: 60,
          targetQuestions: 40,
          correctQuestions: 35,
          wrongQuestions: 5,
          skippedQuestions: 0,
          notes: 'Retry attempt',
          clientSubmissionId: submissionId,
        },
        USER_A
      );

      // Reconciled without error!
      expect(retryResult.error).toBeNull();
      expect(retryResult.data?.id).toBe('sess_originally_committed');
      expect(retryResult.data?.clientSubmissionId).toBe(submissionId);
    });

    it('propagates error when 23505 is NOT related to client_submission_id', async () => {
      const unrelatedError = {
        code: '23505',
        constraint: 'study_sessions_pkey',
        message: 'duplicate key value violates unique constraint "study_sessions_pkey"',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: null, error: unrelatedError });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });

      vi.mocked(supabase.from).mockReturnValue({
        insert: mockInsert,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await createStudySession(
        {
          subjectId: 'sub_1',
          studyDate: '2026-10-07',
          durationMinutes: 45,
          clientSubmissionId: 'sub_abc',
        },
        USER_A
      );

      expect(result.data).toBeNull();
      expect(result.error).not.toBeNull();
    });
  });

  describe('4. Multi-Tenant User Isolation', () => {
    it('scopes submission idempotency key to user_id (User A and User B cannot conflict)', async () => {
      const sharedKey = 'sub_common_identifier_123';

      // Both User A and User B can insert with this key as it is scoped to (user_id, client_submission_id)
      const mockRowA = {
        id: 'sess_user_a',
        user_id: USER_A,
        subject_id: 'sub_1',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 50,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: 'User A session',
        client_submission_id: sharedKey,
        created_at: '2026-10-07T10:00:00Z',
        updated_at: '2026-10-07T10:00:00Z',
      };

      const mockRowB = {
        id: 'sess_user_b',
        user_id: USER_B,
        subject_id: 'sub_2',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 50,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: 'User B session',
        client_submission_id: sharedKey,
        created_at: '2026-10-07T10:05:00Z',
        updated_at: '2026-10-07T10:05:00Z',
      };

      const mockInsert = vi.fn().mockImplementation((payload) => {
        const returnedRow = payload.user_id === USER_A ? mockRowA : mockRowB;
        return {
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: returnedRow, error: null }),
          }),
        };
      });

      vi.mocked(supabase.from).mockReturnValue({
        insert: mockInsert,
      } as unknown as ReturnType<typeof supabase.from>);

      const resA = await createStudySession(
        { subjectId: 'sub_1', studyDate: '2026-10-07', durationMinutes: 50, clientSubmissionId: sharedKey },
        USER_A
      );
      const resB = await createStudySession(
        { subjectId: 'sub_2', studyDate: '2026-10-07', durationMinutes: 50, clientSubmissionId: sharedKey },
        USER_B
      );

      expect(resA.data?.id).toBe('sess_user_a');
      expect(resB.data?.id).toBe('sess_user_b');
      expect(resA.data?.clientSubmissionId).toBe(sharedKey);
      expect(resB.data?.clientSubmissionId).toBe(sharedKey);
    });
  });
});
