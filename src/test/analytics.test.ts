import { describe, it, expect } from 'vitest';
import {
  computeAnalytics,
  buildTrendPoints,
  buildSubjectPerformance,
  buildSubjectExamBreakdown,
  computePeriodDateRanges,
  formatYMD,
  parseYMD,
} from '@/services/analytics';
import type { StudySessionWithRelations } from '@/types';

// Helper to construct mock StudySessionWithRelations
function createMockSession(
  overrides: Partial<StudySessionWithRelations> = {}
): StudySessionWithRelations {
  return {
    id: overrides.id ?? 'session-1',
    userId: overrides.userId ?? 'user-1',
    subjectId: overrides.subjectId ?? 'sub-physics',
    examId: overrides.examId !== undefined ? overrides.examId : null,
    studyDate: overrides.studyDate ?? '2026-10-05',
    durationMinutes: overrides.durationMinutes ?? 60,
    targetQuestions: overrides.targetQuestions !== undefined ? overrides.targetQuestions : 50,
    correctQuestions: overrides.correctQuestions !== undefined ? overrides.correctQuestions : 40,
    wrongQuestions: overrides.wrongQuestions !== undefined ? overrides.wrongQuestions : 10,
    skippedQuestions: overrides.skippedQuestions !== undefined ? overrides.skippedQuestions : 5,
    notes: overrides.notes ?? null,
    createdAt: overrides.createdAt ?? '2026-10-05T10:00:00Z',
    updatedAt: overrides.updatedAt ?? '2026-10-05T10:00:00Z',
    subject: overrides.subject !== undefined
      ? overrides.subject
      : { id: overrides.subjectId ?? 'sub-physics', name: 'Physics', status: 'active' },
    exam: overrides.exam !== undefined
      ? overrides.exam
      : overrides.examId
      ? { id: overrides.examId, name: 'NEET PG', status: 'active', targetDate: null }
      : null,
  };
}

describe('QTracker Canonical Analytics Engine (PRD Section 7 & Phase 4)', () => {
  const refDate = new Date(2026, 9, 7); // 2026-10-07 (local midnight)

  describe('Date Helpers & Range Math', () => {
    it('formats and parses local YMD dates without timezone shifting', () => {
      const d = new Date(2026, 9, 7);
      expect(formatYMD(d)).toBe('2026-10-07');

      const parsed = parseYMD('2026-10-07');
      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(9);
      expect(parsed.getDate()).toBe(7);
    });

    it('computes rolling date ranges for today, 7d, 30d, and preceding comparison periods', () => {
      const todayRange = computePeriodDateRanges({ timeWindow: 'today' }, refDate);
      expect(todayRange.currentStart).toBe('2026-10-07');
      expect(todayRange.currentEnd).toBe('2026-10-07');
      expect(todayRange.prevStart).toBe('2026-10-06');
      expect(todayRange.prevEnd).toBe('2026-10-06');

      const range7 = computePeriodDateRanges({ timeWindow: '7d' }, refDate);
      expect(range7.currentStart).toBe('2026-10-01');
      expect(range7.currentEnd).toBe('2026-10-07');
      expect(range7.prevStart).toBe('2026-09-24');
      expect(range7.prevEnd).toBe('2026-09-30');

      const range30 = computePeriodDateRanges({ timeWindow: '30d' }, refDate);
      expect(range30.currentStart).toBe('2026-09-08');
      expect(range30.currentEnd).toBe('2026-10-07');
      expect(range30.prevStart).toBe('2026-08-09');
      expect(range30.prevEnd).toBe('2026-09-07');
    });

    it('computes custom date range and equivalent-duration preceding period', () => {
      const customRange = computePeriodDateRanges(
        { timeWindow: 'custom', startDate: '2026-10-01', endDate: '2026-10-05' },
        refDate
      );
      // 5 days: Oct 1 - Oct 5
      expect(customRange.currentStart).toBe('2026-10-01');
      expect(customRange.currentEnd).toBe('2026-10-05');
      // Previous 5 days: Sep 26 - Sep 30
      expect(customRange.prevStart).toBe('2026-09-26');
      expect(customRange.prevEnd).toBe('2026-09-30');
    });
  });

  describe('PRD Section 38: Weighted Accuracy Aggregation', () => {
    it('strictly calculates weighted period accuracy (total_correct / total_attempted * 100)', () => {
      // PRD Specification:
      // Session A: 100 attempted, 90 correct (90% accuracy)
      // Session B: 10 attempted, 0 correct (0% accuracy)
      // Unweighted average would be (90 + 0) / 2 = 45% -> WRONG
      // Weighted period accuracy: (90 + 0) / (100 + 10) * 100 = 90 / 110 = 81.82% -> CORRECT
      const sessionA = createMockSession({
        id: 'session-a',
        studyDate: '2026-10-06',
        correctQuestions: 90,
        wrongQuestions: 10, // attempted = 100
      });
      const sessionB = createMockSession({
        id: 'session-b',
        studyDate: '2026-10-07',
        correctQuestions: 0,
        wrongQuestions: 10, // attempted = 10
      });

      const result = computeAnalytics([sessionA, sessionB], { timeWindow: 'all_time' }, refDate);

      expect(result.summary.metrics.attempted).toBe(110);
      expect(result.summary.metrics.accuracy).toBe(81.8); // 81.82% rounded to 1 decimal place
      expect(result.summary.metrics.accuracy).not.toBe(45);
    });
  });

  describe('PRD Section 39: Time-Only Session Behavior', () => {
    it('handles sessions with duration only and null question statistics without fabricating 0% accuracy', () => {
      const timeOnlySession = createMockSession({
        id: 'time-only-1',
        durationMinutes: 120,
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        studyDate: '2026-10-07',
      });

      const result = computeAnalytics([timeOnlySession], { timeWindow: 'today' }, refDate);

      expect(result.summary.totalStudyMinutes).toBe(120);
      expect(result.summary.totalSessions).toBe(1);
      expect(result.summary.activeStudyDays).toBe(1);
      expect(result.summary.metrics.attempted).toBe(0);
      expect(result.summary.metrics.accuracy).toBeNull();
      expect(result.summary.metrics.questionsPerHour).toBeNull();
      expect(result.hasAnySessions).toBe(true);
      expect(result.hasSufficientQuestionData).toBe(false);
    });
  });

  describe('PRD Section 40: "No Exam" Stream Behavior', () => {
    it('properly categorizes exam_id = null as "No Exam" without fake exam database records', () => {
      const noExamSession = createMockSession({
        id: 'no-exam-1',
        subjectId: 'sub-physics',
        subject: { id: 'sub-physics', name: 'Physics', status: 'active' },
        examId: null,
        exam: null,
        studyDate: '2026-10-07',
        durationMinutes: 45,
        correctQuestions: 20,
        wrongQuestions: 5,
      });

      const result = computeAnalytics([noExamSession], { timeWindow: 'today' }, refDate);

      // Subject breakdown contains Physics
      expect(result.subjectBreakdown).toHaveLength(1);
      expect(result.subjectBreakdown[0]?.subjectName).toBe('Physics');

      // Exam breakdown contains "No Exam"
      expect(result.examBreakdown).toHaveLength(1);
      expect(result.examBreakdown[0]?.examId).toBeNull();
      expect(result.examBreakdown[0]?.examName).toBe('No Exam');
      expect(result.examBreakdown[0]?.studyMinutes).toBe(45);
      expect(result.examBreakdown[0]?.accuracy).toBe(80.0);
    });

    it('filters sessions specifically by examId = "no_exam"', () => {
      const noExamSession = createMockSession({
        id: 'session-no-exam',
        examId: null,
        exam: null,
        studyDate: '2026-10-07',
      });
      const withExamSession = createMockSession({
        id: 'session-with-exam',
        examId: 'exam-jee',
        exam: { id: 'exam-jee', name: 'JEE Advanced', status: 'active', targetDate: null },
        studyDate: '2026-10-07',
      });

      const result = computeAnalytics(
        [noExamSession, withExamSession],
        { timeWindow: 'today', examId: 'no_exam' },
        refDate
      );

      expect(result.summary.totalSessions).toBe(1);
      expect(result.filteredSessions[0]?.id).toBe('session-no-exam');
    });
  });

  describe('Active Study Days Aggregation', () => {
    it('counts distinct study dates when multiple sessions occur on the same day', () => {
      const session1 = createMockSession({
        id: 's1',
        studyDate: '2026-10-05',
        durationMinutes: 30,
      });
      const session2 = createMockSession({
        id: 's2',
        studyDate: '2026-10-05',
        durationMinutes: 45,
      });
      const session3 = createMockSession({
        id: 's3',
        studyDate: '2026-10-06',
        durationMinutes: 60,
      });

      const result = computeAnalytics([session1, session2, session3], { timeWindow: '7d' }, refDate);

      expect(result.summary.totalSessions).toBe(3);
      expect(result.summary.totalStudyMinutes).toBe(135);
      expect(result.summary.activeStudyDays).toBe(2); // Oct 5 and Oct 6
    });
  });

  describe('Target Completion & Rate Aggregation', () => {
    it('calculates target completion from total attempts / total targets', () => {
      const s1 = createMockSession({
        targetQuestions: 50,
        correctQuestions: 30,
        wrongQuestions: 10, // attempted = 40
      });
      const s2 = createMockSession({
        targetQuestions: 50,
        correctQuestions: 40,
        wrongQuestions: 10, // attempted = 50
      });

      const result = computeAnalytics([s1, s2], { timeWindow: 'all_time' }, refDate);

      // Total attempted: 90. Total target: 100.
      expect(result.summary.metrics.targetCompletion).toBe(90.0);
    });

    it('returns null for target completion when target is 0 or absent', () => {
      const s = createMockSession({
        targetQuestions: 0,
        correctQuestions: 15,
        wrongQuestions: 5,
      });

      const result = computeAnalytics([s], { timeWindow: 'all_time' }, refDate);
      expect(result.summary.metrics.targetCompletion).toBeNull();
    });
  });

  describe('Questions Per Hour and Velocity', () => {
    it('calculates velocity as attempted / (durationMinutes / 60)', () => {
      const s = createMockSession({
        durationMinutes: 90, // 1.5 hours
        correctQuestions: 40,
        wrongQuestions: 20, // 60 attempted
      });

      const result = computeAnalytics([s], { timeWindow: 'all_time' }, refDate);
      // 60 / 1.5 = 40.0 questions/hour
      expect(result.summary.metrics.questionsPerHour).toBe(40.0);
    });

    it('returns null for velocity when duration is 0', () => {
      const s = createMockSession({
        durationMinutes: 0,
        correctQuestions: 10,
        wrongQuestions: 0,
      });

      const result = computeAnalytics([s], { timeWindow: 'all_time' }, refDate);
      expect(result.summary.metrics.questionsPerHour).toBeNull();
    });
  });

  describe('Dimensional Filtering', () => {
    const sPhysics = createMockSession({
      id: 'p1',
      subjectId: 'sub-phys',
      examId: null,
      studyDate: '2026-10-05',
    });
    const sChemNEET = createMockSession({
      id: 'c1',
      subjectId: 'sub-chem',
      examId: 'exam-neet',
      studyDate: '2026-10-05',
    });
    const sBioNEET = createMockSession({
      id: 'b1',
      subjectId: 'sub-bio',
      examId: 'exam-neet',
      studyDate: '2026-10-06',
    });

    it('filters correctly by subject', () => {
      const result = computeAnalytics(
        [sPhysics, sChemNEET, sBioNEET],
        { timeWindow: '7d', subjectId: 'sub-chem' },
        refDate
      );
      expect(result.summary.totalSessions).toBe(1);
      expect(result.filteredSessions[0]?.id).toBe('c1');
    });

    it('filters correctly by exam', () => {
      const result = computeAnalytics(
        [sPhysics, sChemNEET, sBioNEET],
        { timeWindow: '7d', examId: 'exam-neet' },
        refDate
      );
      expect(result.summary.totalSessions).toBe(2);
    });

    it('combines subject and exam filters simultaneously', () => {
      const result = computeAnalytics(
        [sPhysics, sChemNEET, sBioNEET],
        { timeWindow: '7d', subjectId: 'sub-chem', examId: 'exam-neet' },
        refDate
      );
      expect(result.summary.totalSessions).toBe(1);
      expect(result.filteredSessions[0]?.id).toBe('c1');

      const nonMatching = computeAnalytics(
        [sPhysics, sChemNEET, sBioNEET],
        { timeWindow: '7d', subjectId: 'sub-phys', examId: 'exam-neet' },
        refDate
      );
      expect(nonMatching.summary.totalSessions).toBe(0);
    });
  });

  describe('Period Comparison Engine', () => {
    it('compares 7-day period with preceding 7-day period (percentage points for accuracy, relative % for study time)', () => {
      // Current 7d: Oct 1 - Oct 7
      // Prev 7d: Sep 24 - Sep 30
      const currentSession = createMockSession({
        studyDate: '2026-10-05',
        durationMinutes: 120,
        correctQuestions: 80,
        wrongQuestions: 20, // 80% accuracy
      });

      const prevSession = createMockSession({
        studyDate: '2026-09-28',
        durationMinutes: 60,
        correctQuestions: 70,
        wrongQuestions: 30, // 70% accuracy
      });

      const result = computeAnalytics([currentSession, prevSession], { timeWindow: '7d' }, refDate);

      expect(result.comparison.hasComparison).toBe(true);
      // Accuracy changed from 70% to 80% -> +10.0 percentage points
      expect(result.comparison.accuracyChangePp).toBe(10.0);
      // Study time changed from 60m to 120m -> +100.0%
      expect(result.comparison.studyTimeChangePercent).toBe(100.0);
    });

    it('handles zero baselines safely without dividing by zero', () => {
      const currentSession = createMockSession({
        studyDate: '2026-10-07',
        durationMinutes: 60,
        correctQuestions: 10,
        wrongQuestions: 0,
      });

      // No sessions in previous period
      const result = computeAnalytics([currentSession], { timeWindow: 'today' }, refDate);

      expect(result.comparison.hasComparison).toBe(true);
      expect(result.comparison.studyTimeChangePercent).toBeNull();
      expect(result.comparison.accuracyChangePp).toBeNull();
    });

    it('returns hasComparison = false for all_time window', () => {
      const s = createMockSession({ studyDate: '2026-10-07' });
      const result = computeAnalytics([s], { timeWindow: 'all_time' }, refDate);
      expect(result.comparison.hasComparison).toBe(false);
    });
  });

  describe('Continuous Trend Points Generation', () => {
    it('generates continuous sequence of calendar days in selected period including inactive days', () => {
      const s1 = createMockSession({
        studyDate: '2026-10-05',
        durationMinutes: 60,
        correctQuestions: 30,
        wrongQuestions: 10,
      });

      const points = buildTrendPoints([s1], { timeWindow: '7d' }, refDate);

      // 7 days total: Oct 1 through Oct 7
      expect(points).toHaveLength(7);
      expect(points[0]?.date).toBe('2026-10-01');
      expect(points[6]?.date).toBe('2026-10-07');

      // Inactive day (Oct 1) has 0 study minutes and null accuracy
      expect(points[0]?.studyMinutes).toBe(0);
      expect(points[0]?.accuracy).toBeNull();

      // Active day (Oct 5)
      const oct5Point = points.find((p) => p.date === '2026-10-05');
      expect(oct5Point).toBeDefined();
      expect(oct5Point?.studyMinutes).toBe(60);
      expect(oct5Point?.accuracy).toBe(75.0);
    });
  });

  describe('Subject and Exam Performance Matrix Aggregators', () => {
    it('calculates deterministic subject breakdowns with effort share percentages', () => {
      const sPhys = createMockSession({
        subjectId: 'p',
        subject: { id: 'p', name: 'Physics', status: 'active' },
        durationMinutes: 60,
        correctQuestions: 40,
        wrongQuestions: 10,
      });
      const sChem = createMockSession({
        subjectId: 'c',
        subject: { id: 'c', name: 'Chemistry', status: 'active' },
        durationMinutes: 120,
        correctQuestions: 50,
        wrongQuestions: 50,
      });

      const subjects = buildSubjectPerformance([sPhys, sChem], 180);

      // Sorted by study time descending: Chemistry first, then Physics
      expect(subjects[0]?.subjectName).toBe('Chemistry');
      expect(subjects[0]?.effortSharePercent).toBe(66.7);
      expect(subjects[0]?.accuracy).toBe(50.0);

      expect(subjects[1]?.subjectName).toBe('Physics');
      expect(subjects[1]?.effortSharePercent).toBe(33.3);
      expect(subjects[1]?.accuracy).toBe(80.0);
    });

    it('calculates composite subject + exam pairs in buildSubjectExamBreakdown', () => {
      const s1 = createMockSession({
        subjectId: 'p',
        subject: { id: 'p', name: 'Physics', status: 'active' },
        examId: null,
      });
      const s2 = createMockSession({
        subjectId: 'p',
        subject: { id: 'p', name: 'Physics', status: 'active' },
        examId: 'neet',
        exam: { id: 'neet', name: 'NEET PG', status: 'active', targetDate: null },
      });

      const pairs = buildSubjectExamBreakdown([s1, s2]);

      expect(pairs).toHaveLength(2);
      expect(pairs.some((p) => p.subjectName === 'Physics' && p.examName === 'No Exam')).toBe(true);
      expect(pairs.some((p) => p.subjectName === 'Physics' && p.examName === 'NEET PG')).toBe(true);
    });
  });
});
