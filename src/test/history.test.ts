/**
 * QTracker Phase 6 Performance History Test Suite
 * Covers:
 * - Advanced composable filtering (date, subject, exam, no-exam first-class, characteristics, search)
 * - Deterministic sorting with stable tie-breaking
 * - Canonical metric calculation for time-only vs question-bearing sessions
 * - Session editing via service layer (valid updates, constraint rejections, exam <-> no-exam transitions)
 * - User isolation and historical integrity
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { StudySessionWithRelations } from '@/types';
import {
  filterHistorySessions,
  sortHistorySessions,
  computeHistorySummary,
  type HistoryFilters,
} from '@/features/history';
import { updateStudySession, deleteStudySession } from '@/services/studySessions';
import { supabase } from '@/lib/supabase';

// Mock Supabase client
vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    supabase: {
      from: vi.fn(),
      auth: {
        getUser: vi.fn(),
      },
    },
    isSupabaseConfigured: () => true,
  };
});

const TEST_USER_ID = 'usr-history-audit-001';
const OTHER_USER_ID = 'usr-other-002';

function createMockSession(
  overrides: Partial<StudySessionWithRelations> = {}
): StudySessionWithRelations {
  return {
    id: `sess-${Math.random().toString(36).slice(2, 7)}`,
    userId: TEST_USER_ID,
    subjectId: 'sub-physics',
    examId: 'exam-jee',
    studyDate: '2026-10-07',
    durationMinutes: 60,
    targetQuestions: null,
    correctQuestions: 24,
    wrongQuestions: 6,
    skippedQuestions: 0,
    notes: 'Kinematics problem set',
    createdAt: '2026-10-07T10:00:00Z',
    updatedAt: '2026-10-07T10:00:00Z',
    subject: { id: 'sub-physics', name: 'Physics', status: 'active' },
    exam: { id: 'exam-jee', name: 'JEE Advanced', status: 'active', targetDate: null },
    ...overrides,
  };
}

describe('Phase 6: Performance History + Advanced Filtering & Drill-Down', () => {
  const referenceDate = new Date(2026, 9, 7); // 2026-10-07 local

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: {
        user: { id: TEST_USER_ID, email: 'student@example.com' } as unknown as import('@supabase/supabase-js').User,
      },
      error: null,
    });
  });

  // =========================================================================
  // 1. ADVANCED FILTERING
  // =========================================================================
  describe('1. Advanced Composable Filtering', () => {
    const defaultFilters: HistoryFilters = {
      dateRange: 'all_time',
      customStartDate: '',
      customEndDate: '',
      subjectId: 'all',
      examId: 'all',
      characteristic: 'all',
      searchQuery: '',
    };

    const dataset: StudySessionWithRelations[] = [
      createMockSession({
        id: 's1',
        studyDate: '2026-10-07',
        subjectId: 'sub-physics',
        examId: 'exam-jee',
        correctQuestions: 20,
        wrongQuestions: 5,
        notes: 'Projectile motion',
      }),
      createMockSession({
        id: 's2',
        studyDate: '2026-10-05',
        subjectId: 'sub-chemistry',
        examId: null, // First-class No Exam
        subject: { id: 'sub-chemistry', name: 'Chemistry', status: 'active' },
        exam: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        durationMinutes: 90,
        notes: 'Organic mechanisms reading',
      }),
      createMockSession({
        id: 's3',
        studyDate: '2026-09-25',
        subjectId: 'sub-math',
        examId: 'exam-jee',
        subject: { id: 'sub-math', name: 'Mathematics', status: 'active' },
        exam: { id: 'exam-jee', name: 'JEE Advanced', status: 'active', targetDate: null },
        correctQuestions: 15,
        wrongQuestions: 15,
        targetQuestions: 40,
        notes: 'Calculus derivatives',
      }),
      createMockSession({
        id: 's4',
        studyDate: '2026-09-01',
        subjectId: 'sub-physics',
        examId: null,
        exam: null,
        correctQuestions: 10,
        wrongQuestions: 0,
        notes: 'Optics review',
      }),
    ];

    it('filters by date range: today', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, dateRange: 'today' }, referenceDate);
      expect(filtered.map((s) => s.id)).toEqual(['s1']);
    });

    it('filters by date range: last 7 days', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, dateRange: '7d' }, referenceDate);
      expect(filtered.map((s) => s.id)).toEqual(['s1', 's2']);
    });

    it('filters by date range: last 30 days', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, dateRange: '30d' }, referenceDate);
      expect(filtered.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
    });

    it('filters by custom date range', () => {
      const filtered = filterHistorySessions(
        dataset,
        {
          ...defaultFilters,
          dateRange: 'custom',
          customStartDate: '2026-09-20',
          customEndDate: '2026-10-06',
        },
        referenceDate
      );
      expect(filtered.map((s) => s.id)).toEqual(['s2', 's3']);
    });

    it('filters by specific subject', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, subjectId: 'sub-physics' });
      expect(filtered.map((s) => s.id)).toEqual(['s1', 's4']);
    });

    it('filters by first-class "no_exam" stream', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, examId: 'no_exam' });
      expect(filtered.map((s) => s.id)).toEqual(['s2', 's4']);
      expect(filtered.every((s) => s.examId === null)).toBe(true);
    });

    it('filters by specific exam stream', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, examId: 'exam-jee' });
      expect(filtered.map((s) => s.id)).toEqual(['s1', 's3']);
    });

    it('filters by session characteristic: time_only', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, characteristic: 'time_only' });
      expect(filtered.map((s) => s.id)).toEqual(['s2']);
    });

    it('filters by session characteristic: has_questions', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, characteristic: 'has_questions' });
      expect(filtered.map((s) => s.id)).toEqual(['s1', 's3', 's4']);
    });

    it('filters by session characteristic: has_target', () => {
      const filtered = filterHistorySessions(dataset, { ...defaultFilters, characteristic: 'has_target' });
      expect(filtered.map((s) => s.id)).toEqual(['s3']);
    });

    it('filters by search query over notes, subject, and exam', () => {
      const filteredNotes = filterHistorySessions(dataset, { ...defaultFilters, searchQuery: 'calculus' });
      expect(filteredNotes.map((s) => s.id)).toEqual(['s3']);

      const filteredSubject = filterHistorySessions(dataset, { ...defaultFilters, searchQuery: 'chemistry' });
      expect(filteredSubject.map((s) => s.id)).toEqual(['s2']);
    });

    it('composes multiple simultaneous filters correctly', () => {
      // 30 days + Physics + No Exam
      const filtered = filterHistorySessions(
        dataset,
        {
          ...defaultFilters,
          dateRange: '30d',
          subjectId: 'sub-physics',
          examId: 'no_exam',
        },
        referenceDate
      );
      // s4 is No Exam + Physics, but outside 30 days (2026-09-01). Result must be empty!
      expect(filtered).toHaveLength(0);

      // 30 days + Physics + JEE Advanced
      const filtered2 = filterHistorySessions(
        dataset,
        {
          ...defaultFilters,
          dateRange: '30d',
          subjectId: 'sub-physics',
          examId: 'exam-jee',
        },
        referenceDate
      );
      expect(filtered2.map((s) => s.id)).toEqual(['s1']);
    });
  });

  // =========================================================================
  // 2. DETERMINISTIC SORTING & TIE-BREAKING
  // =========================================================================
  describe('2. Deterministic Sorting & Tie-Breaking', () => {
    const sessionsToSort: StudySessionWithRelations[] = [
      createMockSession({ id: 'b-sess', studyDate: '2026-10-05', durationMinutes: 45, correctQuestions: 20, wrongQuestions: 0 }), // 100%
      createMockSession({ id: 'a-sess', studyDate: '2026-10-05', durationMinutes: 90, correctQuestions: 10, wrongQuestions: 10 }), // 50%
      createMockSession({ id: 'c-sess', studyDate: '2026-10-07', durationMinutes: 60, correctQuestions: 18, wrongQuestions: 6 }), // 75%
      createMockSession({ id: 'd-sess', studyDate: '2026-10-01', durationMinutes: 120, correctQuestions: null, wrongQuestions: null }), // null accuracy
    ];

    it('sorts by date newest first with deterministic tie-breaking', () => {
      const sorted = sortHistorySessions(sessionsToSort, { field: 'date', direction: 'desc' });
      expect(sorted[0]?.id).toBe('c-sess'); // 2026-10-07
      expect(sorted[3]?.id).toBe('d-sess'); // 2026-10-01
      // On 2026-10-05, tie-breaker is session ID
      const oct5 = sorted.slice(1, 3).map((s) => s.id);
      expect(oct5).toEqual(['a-sess', 'b-sess']);
    });

    it('sorts by duration descending and ascending', () => {
      const sortedDesc = sortHistorySessions(sessionsToSort, { field: 'duration', direction: 'desc' });
      expect(sortedDesc.map((s) => s.durationMinutes)).toEqual([120, 90, 60, 45]);

      const sortedAsc = sortHistorySessions(sessionsToSort, { field: 'duration', direction: 'asc' });
      expect(sortedAsc.map((s) => s.durationMinutes)).toEqual([45, 60, 90, 120]);
    });

    it('sorts by accuracy with nulls placed at the bottom in desc order', () => {
      const sortedDesc = sortHistorySessions(sessionsToSort, { field: 'accuracy', direction: 'desc' });
      expect(sortedDesc[0]?.id).toBe('b-sess'); // 100%
      expect(sortedDesc[1]?.id).toBe('c-sess'); // 75%
      expect(sortedDesc[2]?.id).toBe('a-sess'); // 50%
      expect(sortedDesc[3]?.id).toBe('d-sess'); // null accuracy
    });

    it('sorts by attempted questions', () => {
      const sortedDesc = sortHistorySessions(sessionsToSort, { field: 'attempted', direction: 'desc' });
      // c-sess: 18+6 = 24; b-sess: 20; a-sess: 20; d-sess: 0
      expect(sortedDesc[0]?.id).toBe('c-sess');
      expect(sortedDesc[3]?.id).toBe('d-sess');
    });
  });

  // =========================================================================
  // 3. CANONICAL SUMMARY METRICS (NO PERCENTAGE AVERAGING)
  // =========================================================================
  describe('3. Canonical Filtered Summary Metrics', () => {
    it('computes weighted accuracy across filtered sessions without percentage averaging', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', durationMinutes: 60, correctQuestions: 10, wrongQuestions: 10 }), // 10/20 = 50%
        createMockSession({ id: 's2', durationMinutes: 120, correctQuestions: 70, wrongQuestions: 10 }), // 70/80 = 87.5%
        createMockSession({ id: 's3', durationMinutes: 60, correctQuestions: null, wrongQuestions: null }), // Time only
      ];

      const summary = computeHistorySummary(sessions);

      expect(summary.totalSessions).toBe(3);
      expect(summary.totalStudyMinutes).toBe(240); // 4 hours
      expect(summary.totalAttempted).toBe(100); // 20 + 80
      expect(summary.totalCorrect).toBe(80); // 10 + 70
      // Weighted accuracy = (80 / 100) * 100 = 80.0% (NOT mean of 50 and 87.5 = 68.75%!)
      expect(summary.weightedAccuracy).toBe(80);
      // Questions per hour = 100 attempted / 4.0 hours = 25.0 q/h
      expect(summary.questionsPerHour).toBe(25);
    });

    it('returns mathematically honest null accuracy when all sessions are time-only', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', durationMinutes: 45, correctQuestions: null, wrongQuestions: null }),
        createMockSession({ id: 's2', durationMinutes: 60, correctQuestions: null, wrongQuestions: null }),
      ];

      const summary = computeHistorySummary(sessions);

      expect(summary.totalSessions).toBe(2);
      expect(summary.totalStudyMinutes).toBe(105);
      expect(summary.totalAttempted).toBe(0);
      expect(summary.weightedAccuracy).toBeNull();
      expect(summary.questionsPerHour).toBeNull();
    });
  });

  // =========================================================================
  // 4. SESSION EDITING & CONSTRAINTS (SERVICE LAYER)
  // =========================================================================
  describe('4. Session Editing & Database Constraints', () => {
    it('successfully updates an existing session and returns updated relation model', async () => {
      const updatedRow = {
        id: 'sess-edit-1',
        user_id: TEST_USER_ID,
        subject_id: 'sub-math',
        exam_id: 'exam-jee',
        study_date: '2026-10-06',
        duration_minutes: 90,
        target_questions: 45,
        correct_questions: 35,
        wrong_questions: 5,
        skipped_questions: 5,
        notes: 'Updated notes after review',
        created_at: '2026-10-06T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
        subjects: { id: 'sub-math', name: 'Mathematics', status: 'active' },
        exams: { id: 'exam-jee', name: 'JEE Advanced', status: 'active', target_date: null },
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockEq2 = vi.fn().mockReturnValue({ select: mockSelect });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq1 });

      vi.mocked(supabase.from).mockReturnValue({
        update: mockUpdate,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await updateStudySession(
        'sess-edit-1',
        {
          studyDate: '2026-10-06',
          subjectId: 'sub-math',
          durationMinutes: 90,
          targetQuestions: 45,
          correctQuestions: 35,
          wrongQuestions: 5,
          skippedQuestions: 5,
          notes: 'Updated notes after review',
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.id).toBe('sess-edit-1');
      expect(result.data?.durationMinutes).toBe(90);
      expect(result.data?.subject?.name).toBe('Mathematics');
      expect(mockEq1).toHaveBeenCalledWith('id', 'sess-edit-1');
      expect(mockEq2).toHaveBeenCalledWith('user_id', TEST_USER_ID);
    });

    it('supports transitioning session from an exam stream to "No Exam" (examId = null)', async () => {
      const updatedRow = {
        id: 'sess-edit-2',
        user_id: TEST_USER_ID,
        subject_id: 'sub-physics',
        exam_id: null, // Successfully cleared
        study_date: '2026-10-07',
        duration_minutes: 60,
        target_questions: null,
        correct_questions: null,
        wrong_questions: null,
        skipped_questions: null,
        notes: null,
        created_at: '2026-10-07T00:00:00Z',
        updated_at: '2026-10-07T00:00:00Z',
        subjects: { id: 'sub-physics', name: 'Physics', status: 'active' },
        exams: null,
      };

      const mockSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockEq2 = vi.fn().mockReturnValue({ select: mockSelect });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq1 });

      vi.mocked(supabase.from).mockReturnValue({
        update: mockUpdate,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await updateStudySession(
        'sess-edit-2',
        {
          examId: null, // Clear exam
        },
        TEST_USER_ID
      );

      expect(result.error).toBeNull();
      expect(result.data?.examId).toBeNull();
      expect(result.data?.exam).toBeNull();
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          exam_id: null,
        })
      );
    });

    it('rejects invalid updates before persistence: non-positive duration', async () => {
      const result = await updateStudySession(
        'sess-edit-3',
        { durationMinutes: 0 },
        TEST_USER_ID
      );
      expect(result.data).toBeNull();
      expect(result.error).toContain('greater than zero minutes');
    });

    it('rejects invalid updates before persistence: negative question counts', async () => {
      const resTarget = await updateStudySession('s1', { targetQuestions: -1 }, TEST_USER_ID);
      expect(resTarget.error).toContain('cannot be negative');

      const resCorrect = await updateStudySession('s1', { correctQuestions: -5 }, TEST_USER_ID);
      expect(resCorrect.error).toContain('cannot be negative');

      const resWrong = await updateStudySession('s1', { wrongQuestions: -2 }, TEST_USER_ID);
      expect(resWrong.error).toContain('cannot be negative');

      const resSkipped = await updateStudySession('s1', { skippedQuestions: -10 }, TEST_USER_ID);
      expect(resSkipped.error).toContain('cannot be negative');
    });

    it('rejects empty study date on edit', async () => {
      const result = await updateStudySession('s1', { studyDate: '   ' }, TEST_USER_ID);
      expect(result.data).toBeNull();
      expect(result.error).toContain('Study date is required');
    });
  });

  // =========================================================================
  // 5. SESSION DELETION & USER ISOLATION
  // =========================================================================
  describe('5. Session Deletion & User Isolation', () => {
    it('deletes session strictly scoped to authenticated user_id', async () => {
      const mockEq2 = vi.fn().mockResolvedValue({ error: null });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockDelete = vi.fn().mockReturnValue({ eq: mockEq1 });

      vi.mocked(supabase.from).mockReturnValue({
        delete: mockDelete,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await deleteStudySession('sess-delete-1', TEST_USER_ID);

      expect(result.error).toBeNull();
      expect(result.data).toBe(true);
      expect(mockEq1).toHaveBeenCalledWith('id', 'sess-delete-1');
      expect(mockEq2).toHaveBeenCalledWith('user_id', TEST_USER_ID);
    });

    it('rejects deletion if session id is missing or whitespace', async () => {
      const resultEmpty = await deleteStudySession('', TEST_USER_ID);
      expect(resultEmpty.data).toBeNull();
      expect(resultEmpty.error).toBe('Session ID is required.');

      const resultWhitespace = await deleteStudySession('   ', TEST_USER_ID);
      expect(resultWhitespace.data).toBeNull();
      expect(resultWhitespace.error).toBe('Session ID is required.');
    });

    it('propagates safe formatted error when database deletion encounters an RLS or database error', async () => {
      const mockEq2 = vi.fn().mockResolvedValue({
        error: { code: '42501', message: 'permission denied for table study_sessions' },
      });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockDelete = vi.fn().mockReturnValue({ eq: mockEq1 });

      vi.mocked(supabase.from).mockReturnValue({
        delete: mockDelete,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await deleteStudySession('sess-delete-unauthorized', TEST_USER_ID);

      expect(result.data).toBeNull();
      expect(result.error).toBe('Access denied. You do not have permission to modify this record.');
    });

    it('rejects deletion when user is unauthenticated', async () => {
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: null },
        error: null,
      } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);

      const result = await deleteStudySession('sess-1');

      expect(result.data).toBeNull();
      expect(result.error).toContain('Authentication required');
    });

    it('prevents cross-user mutation by strictly binding user_id from session context', async () => {
      // Simulate user attempting to update with another user's identity
      const mockSingle = vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'RLS policy violation' },
      });
      const mockSelect = vi.fn().mockReturnValue({ single: mockSingle });
      const mockEq2 = vi.fn().mockReturnValue({ select: mockSelect });
      const mockEq1 = vi.fn().mockReturnValue({ eq: mockEq2 });
      const mockUpdate = vi.fn().mockReturnValue({ eq: mockEq1 });

      vi.mocked(supabase.from).mockReturnValue({
        update: mockUpdate,
      } as unknown as ReturnType<typeof supabase.from>);

      const result = await updateStudySession('sess-alien', { durationMinutes: 60 }, OTHER_USER_ID);
      expect(result.data).toBeNull();
      expect(result.error).toContain('Access denied');
    });
  });
});
