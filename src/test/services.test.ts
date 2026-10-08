/**
 * QTracker Service Layer & Persistence Unit Tests
 *
 * Test Classification:
 * - UNIT TESTS: Service functions, parameter validation, domain mappers, error formatters,
 *   and metric engine aggregations.
 * - INTEGRATION TESTS: Tested using mocked Supabase persistence boundary.
 * - DATABASE/RLS TESTS: Documented in test headers; live RLS requires a running PostgreSQL instance.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  formatErrorMessage,
  mapSubjectRowToDomain,
  mapExamRowToDomain,
  mapSessionRowToDomain,
  mapNotificationRowToDomain,
  mapPreferencesRowToDomain,
  createSubject,
  createExam,
  createStudySession,
  archiveExam,
  archiveSubject,
} from '@/services';
import {
  computeMetrics,
  aggregatePeriodSummary,
  calculateAttempted,
  calculateAccuracy,
} from '@/lib/metrics';
import type { StudySession, StudySessionWithRelations } from '@/types';
import { supabase } from '@/lib/supabase';

// Mock Supabase client
vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    isSupabaseConfigured: vi.fn(() => true),
    supabase: {
      auth: {
        getUser: vi.fn(),
      },
      from: vi.fn(),
    },
  };
});

describe('QTracker Service Layer — Persistence & Business Logic', () => {
  const TEST_USER_ID = 'user-uuid-1234-5678';

  beforeEach(() => {
    vi.clearAllMocks();
    // Default authenticated user mock
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: {
        user: {
          id: TEST_USER_ID,
          email: 'aspirant@qtracker.app',
          app_metadata: {},
          user_metadata: {},
          aud: 'authenticated',
          created_at: new Date().toISOString(),
        },
      },
      error: null,
    });
  });

  // -------------------------------------------------------------
  // 1. Subject Creation
  // -------------------------------------------------------------
  describe('1. Subject Creation & Mapping', () => {
    it('creates subject for authenticated user and maps row to domain', async () => {
      const mockRow = {
        id: 'sub-001',
        user_id: TEST_USER_ID,
        name: 'Internal Medicine',
        status: 'active' as const,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createSubject({ name: 'Internal Medicine' }, TEST_USER_ID);

      expect(result.error).toBeNull();
      expect(result.data).toEqual({
        id: 'sub-001',
        userId: TEST_USER_ID,
        name: 'Internal Medicine',
        status: 'active',
        createdAt: '2026-10-07T00:00:00Z',
      });
      expect(mockInsert).toHaveBeenCalledWith({
        user_id: TEST_USER_ID,
        name: 'Internal Medicine',
        status: 'active',
      });
    });

    it('maps database subject row to domain subject entity', () => {
      const domain = mapSubjectRowToDomain({
        id: 'sub-domain',
        user_id: TEST_USER_ID,
        name: 'Physiology',
        status: 'active',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      });
      expect(domain.id).toBe('sub-domain');
      expect(domain.name).toBe('Physiology');
      expect(domain.userId).toBe(TEST_USER_ID);
    });

    it('rejects subject creation when name is empty', async () => {
      const result = await createSubject({ name: '   ' }, TEST_USER_ID);
      expect(result.data).toBeNull();
      expect(result.error).toContain('cannot be empty');
    });

    it('blocks subject creation for anonymous/unauthenticated users', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null,
      } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);

      const result = await createSubject({ name: 'Biochemistry' });
      expect(result.data).toBeNull();
      expect(result.error).toContain('Authentication required');
    });

    it('translates duplicate subject constraint (23505) into safe user message', () => {
      const formatted = formatErrorMessage(
        {
          code: '23505',
          message: 'duplicate key value violates unique constraint idx_subjects_user_name_unique',
          details: 'Key (user_id, lower(name)) already exists in subjects.',
          hint: '',
        },
        'subject'
      );
      expect(formatted).toBe('An active subject with this name already exists.');
    });
  });

  // -------------------------------------------------------------
  // 2. Exam Creation
  // -------------------------------------------------------------
  describe('2. Exam Creation & Optional Target Date', () => {
    it('creates exam with target date and domain mapping', async () => {
      const mockRow = {
        id: 'exam-001',
        user_id: TEST_USER_ID,
        name: 'NEET PG 2027',
        status: 'active' as const,
        target_date: '2027-03-05',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createExam(
        { name: 'NEET PG 2027', targetDate: '2027-03-05' },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data).toEqual({
        id: 'exam-001',
        userId: TEST_USER_ID,
        name: 'NEET PG 2027',
        status: 'active',
        targetDate: '2027-03-05',
        createdAt: '2026-10-07T00:00:00Z',
      });
    });

    it('maps database exam row to domain exam entity', () => {
      const domain = mapExamRowToDomain({
        id: 'exam-domain',
        user_id: TEST_USER_ID,
        name: 'INICET',
        status: 'active',
        target_date: '2027-05-10',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      });
      expect(domain.id).toBe('exam-domain');
      expect(domain.name).toBe('INICET');
      expect(domain.targetDate).toBe('2027-05-10');
    });

    it('rejects exam creation when name is empty', async () => {
      const result = await createExam({ name: ' ' }, TEST_USER_ID);
      expect(result.data).toBeNull();
      expect(result.error).toContain('cannot be empty');
    });
  });

  // -------------------------------------------------------------
  // 3. Study Session Creation & Validation
  // -------------------------------------------------------------
  describe('3. Study Session Creation & Constraint Validation', () => {
    it('creates complete study session with question counts', async () => {
      const mockRow = {
        id: 'sess-001',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: 'exam-001',
        study_date: '2026-10-07',
        duration_minutes: 90,
        target_questions: 60,
        correct_questions: 48,
        wrong_questions: 12,
        skipped_questions: 5,
        notes: 'High yield cardiology MCQs',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          examId: 'exam-001',
          studyDate: '2026-10-07',
          durationMinutes: 90,
          targetQuestions: 60,
          correctQuestions: 48,
          wrongQuestions: 12,
          skippedQuestions: 5,
          notes: 'High yield cardiology MCQs',
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.durationMinutes).toBe(90);
      expect(result.data?.correctQuestions).toBe(48);
      expect(result.data?.wrongQuestions).toBe(12);
    });

    it('rejects study session when duration <= 0', async () => {
      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          studyDate: '2026-10-07',
          durationMinutes: 0,
        },
        TEST_USER_ID
      );
      expect(result.data).toBeNull();
      expect(result.error).toContain('greater than zero');
    });

    it('rejects study session with negative question count', async () => {
      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          studyDate: '2026-10-07',
          durationMinutes: 45,
          correctQuestions: -5,
        },
        TEST_USER_ID
      );
      expect(result.data).toBeNull();
      expect(result.error).toContain('cannot be negative');
    });
  });

  // -------------------------------------------------------------
  // 4. Optional Exam Behavior
  // -------------------------------------------------------------
  describe('4. Optional Exam Behavior (Critical QTracker Rule)', () => {
    it('creates a session with examId strictly null (General Academic Work)', async () => {
      const mockRow = {
        id: 'sess-no-exam',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 60,
        target_questions: 30,
        correct_questions: 25,
        wrong_questions: 5,
        skipped_questions: 0,
        notes: null,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          examId: null, // Explicitly no exam
          studyDate: '2026-10-07',
          durationMinutes: 60,
          targetQuestions: 30,
          correctQuestions: 25,
          wrongQuestions: 5,
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.examId).toBeNull();
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          exam_id: null,
        })
      );
    });
  });

  // -------------------------------------------------------------
  // 5. Study-Time-Only Session
  // -------------------------------------------------------------
  describe('5. Study-Time-Only Session (Zero Question Activity)', () => {
    it('persists a session with duration only and zero question inputs', async () => {
      const mockRow = {
        id: 'sess-reading-only',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 120,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: 'Textbook reading on Renal Physiology',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          studyDate: '2026-10-07',
          durationMinutes: 120,
          notes: 'Textbook reading on Renal Physiology',
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.durationMinutes).toBe(120);
      expect(result.data?.correctQuestions).toBeNull();
      expect(result.data?.wrongQuestions).toBeNull();
      expect(result.data?.targetQuestions).toBeNull();
    });
  });

  // -------------------------------------------------------------
  // 6. Derived Metric Calculation On Persisted Data
  // -------------------------------------------------------------
  describe('6. Derived Metric Calculation (Canonical Engine)', () => {
    it('calculates attempted = correct + wrong and accurate percentage', () => {
      const attempted = calculateAttempted(45, 15);
      expect(attempted).toBe(60);

      const accuracy = calculateAccuracy(45, attempted);
      expect(accuracy).toBe(75); // (45 / 60) * 100 = 75.0%
    });

    it('returns null accuracy for zero attempts (N/A in UI, not 0%)', () => {
      const attempted = calculateAttempted(0, 0);
      expect(attempted).toBe(0);

      const accuracy = calculateAccuracy(0, attempted);
      expect(accuracy).toBeNull();
    });

    it('computes full metrics bag correctly from persisted session values', () => {
      const metrics = computeMetrics({
        correct: 40,
        wrong: 10,
        skipped: 5,
        target: 50,
        durationMinutes: 60,
      });

      expect(metrics.attempted).toBe(50); // 40 + 10
      expect(metrics.questionOutcomeTotal).toBe(55); // 40 + 10 + 5
      expect(metrics.accuracy).toBe(80); // (40 / 50) * 100
      expect(metrics.targetCompletion).toBe(100); // 50 / 50
      expect(metrics.questionsPerHour).toBe(50); // 50 attempted / 1 hr
    });
  });

  // -------------------------------------------------------------
  // 7. History Retrieval & Relation Joining
  // -------------------------------------------------------------
  describe('7. History Retrieval & Mappers', () => {
    it('maps database session row with joined relations to domain entity', () => {
      const rawJoinedRow = {
        id: 'sess-100',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: 'exam-001',
        study_date: '2026-10-07',
        duration_minutes: 75,
        target_questions: 50,
        correct_questions: 35,
        wrong_questions: 15,
        skipped_questions: 2,
        notes: 'Microbiology review',
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
        subjects: {
          id: 'sub-001',
          name: 'Microbiology',
          status: 'active' as const,
        },
        exams: {
          id: 'exam-001',
          name: 'USMLE Step 1',
          status: 'active' as const,
          target_date: '2026-12-01',
        },
      };

      const domain: StudySessionWithRelations = mapSessionRowToDomain(rawJoinedRow);

      expect(domain.id).toBe('sess-100');
      expect(domain.subject?.name).toBe('Microbiology');
      expect(domain.exam?.name).toBe('USMLE Step 1');
      expect(domain.durationMinutes).toBe(75);
    });

    it('maps database session with null exam correctly', () => {
      const rawJoinedRow = {
        id: 'sess-101',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 60,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: null,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
        subjects: {
          id: 'sub-001',
          name: 'Physics',
          status: 'active' as const,
        },
        exams: null,
      };

      const domain = mapSessionRowToDomain(rawJoinedRow);
      expect(domain.exam).toBeNull();
      expect(domain.subject?.name).toBe('Physics');
    });
  });

  // -------------------------------------------------------------
  // 8. Dashboard Aggregation (Weighted Period Accuracy)
  // -------------------------------------------------------------
  describe('8. Dashboard Aggregation', () => {
    it('aggregates period summary using weighted numerators and denominators', () => {
      const sessions: StudySession[] = [
        {
          id: 's1',
          userId: TEST_USER_ID,
          subjectId: 'sub1',
          examId: null,
          studyDate: '2026-10-01',
          durationMinutes: 60,
          targetQuestions: 50,
          correctQuestions: 10,
          wrongQuestions: 10, // 10/20 = 50%
          skippedQuestions: 0,
          notes: null,
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 's2',
          userId: TEST_USER_ID,
          subjectId: 'sub1',
          examId: null,
          studyDate: '2026-10-02',
          durationMinutes: 120,
          targetQuestions: 100,
          correctQuestions: 70,
          wrongQuestions: 10, // 70/80 = 87.5%
          skippedQuestions: 0,
          notes: null,
          createdAt: '',
          updatedAt: '',
        },
      ];

      const summary = aggregatePeriodSummary(sessions);

      expect(summary.totalStudyMinutes).toBe(180);
      expect(summary.totalSessions).toBe(2);
      expect(summary.activeStudyDays).toBe(2);

      // Weighted calculation:
      // Total correct = 10 + 70 = 80
      // Total attempted = 20 + 80 = 100
      // Weighted accuracy = (80 / 100) * 100 = 80.0%
      // (NOT the unweighted mean (50 + 87.5) / 2 = 68.75%!)
      expect(summary.metrics.attempted).toBe(100);
      expect(summary.metrics.accuracy).toBe(80);
      expect(summary.metrics.targetCompletion).toBe(66.7); // 100 attempted / 150 target = 66.7%
    });
  });

  // -------------------------------------------------------------
  // 9. Notification & Preferences Retrieval
  // -------------------------------------------------------------
  describe('9. Notifications & Preferences Domain Mapping', () => {
    it('maps notification row to domain model', () => {
      const raw = {
        id: 'notif-001',
        user_id: TEST_USER_ID,
        type: 'accuracy_decline',
        title: 'Accuracy Shift Detected',
        body: 'Accuracy dropped by 10 percentage points.',
        severity: 'warning' as const,
        related_date: '2026-10-06',
        alert_fingerprint: 'accuracy_decline:s1_s2_s3:s4_s5_s6',
        read_at: null,
        created_at: '2026-10-07T00:00:00Z',
      };

      const domain = mapNotificationRowToDomain(raw);
      expect(domain.id).toBe('notif-001');
      expect(domain.type).toBe('accuracy_decline');
      expect(domain.severity).toBe('warning');
      expect(domain.alertFingerprint).toBe('accuracy_decline:s1_s2_s3:s4_s5_s6');
      expect(domain.readAt).toBeNull();
    });

    it('maps notification preferences row to domain model', () => {
      const raw = {
        user_id: TEST_USER_ID,
        accuracy_alerts: true,
        time_alerts: false,
        volume_alerts: true,
        consistency_alerts: true,
        push_enabled: false,
        email_enabled: true,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const domain = mapPreferencesRowToDomain(raw);
      expect(domain.userId).toBe(TEST_USER_ID);
      expect(domain.accuracyAlerts).toBe(true);
      expect(domain.timeAlerts).toBe(false);
      expect(domain.emailEnabled).toBe(true);
    });
  });

  // -------------------------------------------------------------
  // 10. Database Integrity & Retention Regressions (Phase 2.1)
  // -------------------------------------------------------------
  describe('10. Database Integrity & Retention Regressions (Phase 2.1)', () => {
    it('Test 1 & 3: Exam remains linked to historical session upon archival', async () => {
      // 1. Archive the exam
      const mockUpdatedExam = {
        id: 'exam-neet-pg',
        user_id: TEST_USER_ID,
        name: 'NEET PG 2027',
        status: 'archived' as const,
        target_date: '2027-03-05',
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockUpdatedExam, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockEq2 = vi.fn().mockReturnValue({ select: mockSelect });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq1 });
      vi.mocked(supabase.from).mockReturnValue(
        { update: mockUpdate } as unknown as ReturnType<typeof supabase.from>
      );

      const archiveResult = await archiveExam('exam-neet-pg', TEST_USER_ID);
      expect(archiveResult.error).toBeNull();
      expect(archiveResult.data?.status).toBe('archived');

      // Also verify soft-archival for subject
      const mockUpdatedSubject = {
        id: 'sub-001',
        user_id: TEST_USER_ID,
        name: 'Pediatrics',
        status: 'archived' as const,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };
      const mockSubSingle = vi.fn().mockResolvedValue({ data: mockUpdatedSubject, error: null });
      const mockSubSelect = vi.fn().mockReturnValue({ single: mockSubSingle });
      const mockSubEq2 = vi.fn().mockReturnValue({ select: mockSubSelect });
      const mockSubEq1 = vi.fn().mockReturnValue({ eq: mockSubEq2 });
      const mockSubUpdate = vi.fn().mockReturnValue({ eq: mockSubEq1 });
      vi.mocked(supabase.from).mockReturnValue(
        { update: mockSubUpdate } as unknown as ReturnType<typeof supabase.from>
      );
      const subArchiveResult = await archiveSubject('sub-001', TEST_USER_ID);
      expect(subArchiveResult.data?.status).toBe('archived');

      // 2. Historical session retains link to the archived exam and subject
      const historicalSessionRow = {
        id: 'sess-history-01',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: 'exam-neet-pg',
        study_date: '2026-10-05',
        duration_minutes: 90,
        target_questions: 50,
        correct_questions: 40,
        wrong_questions: 10,
        skipped_questions: 0,
        notes: 'Pre-archival practice test',
        created_at: '2026-10-05T00:00:00Z',
        updated_at: '2026-10-05T00:00:00Z',
        subjects: {
          id: 'sub-001',
          name: 'Pediatrics',
          status: 'active' as const,
        },
        exams: {
          id: 'exam-neet-pg',
          name: 'NEET PG 2027',
          status: 'archived' as const,
          target_date: '2027-03-05',
        },
      };

      const sessionDomain = mapSessionRowToDomain(historicalSessionRow);
      expect(sessionDomain.examId).toBe('exam-neet-pg');
      expect(sessionDomain.exam).not.toBeNull();
      expect(sessionDomain.exam?.name).toBe('NEET PG 2027');
      expect(sessionDomain.exam?.status).toBe('archived');
    });

    it('Test 2: Hard delete of referenced exam or subject is rejected by ON DELETE RESTRICT', () => {
      // Simulate PostgreSQL rejecting delete because of active study_sessions reference
      const examRestrictError = {
        code: '23503',
        message: 'update or delete on table "exams" violates foreign key constraint "fk_sessions_exam_ownership" on table "study_sessions"',
        details: 'Key (id, user_id)=(exam-001, user-123) is still referenced from table "study_sessions".',
      };

      const formattedExamMsg = formatErrorMessage(examRestrictError, 'exam');
      expect(formattedExamMsg).toBe(
        'Cannot delete exam because historical study sessions still reference it. Archive the exam instead.'
      );

      const subjectRestrictError = {
        code: '23503',
        message: 'update or delete on table "subjects" violates foreign key constraint "fk_sessions_subject_ownership" on table "study_sessions"',
        details: 'Key (id, user_id)=(sub-001, user-123) is still referenced from table "study_sessions".',
      };

      const formattedSubjectMsg = formatErrorMessage(subjectRestrictError, 'subject');
      expect(formattedSubjectMsg).toBe(
        'Cannot delete subject because historical study sessions still reference it. Archive the subject instead.'
      );
    });

    it('Test 4: Cross-user exam and subject references remain rejected by composite foreign keys', () => {
      // User A attempts to create session referencing User B exam
      const crossExamError = {
        code: '23503',
        message: 'insert or update on table "study_sessions" violates foreign key constraint "fk_sessions_exam_ownership"',
        details: 'Key (exam_id, user_id)=(user-b-exam, user-a-id) is not present in table "exams".',
      };

      const formattedExamErr = formatErrorMessage(crossExamError, 'session');
      expect(formattedExamErr).toBe(
        'The selected exam does not exist or does not belong to your account.'
      );

      // User A attempts to create session referencing User B subject
      const crossSubjectError = {
        code: '23503',
        message: 'insert or update on table "study_sessions" violates foreign key constraint "fk_sessions_subject_ownership"',
        details: 'Key (subject_id, user_id)=(user-b-subject, user-a-id) is not present in table "subjects".',
      };

      const formattedSubjectErr = formatErrorMessage(crossSubjectError, 'session');
      expect(formattedSubjectErr).toBe(
        'The selected subject does not exist or does not belong to your account.'
      );
    });

    it('Test 5: Existing optional-exam behavior remains valid (examId = null)', async () => {
      const mockRow = {
        id: 'sess-general',
        user_id: TEST_USER_ID,
        subject_id: 'sub-001',
        exam_id: null,
        study_date: '2026-10-07',
        duration_minutes: 45,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: null,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: mockRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockInsert = vi.fn().mockReturnValue({ select: mockSelect });
      vi.mocked(supabase.from).mockReturnValue(
        { insert: mockInsert } as unknown as ReturnType<typeof supabase.from>
      );

      const result = await createStudySession(
        {
          subjectId: 'sub-001',
          examId: null,
          studyDate: '2026-10-07',
          durationMinutes: 45,
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.examId).toBeNull();
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          exam_id: null,
        })
      );
    });
  });
});

