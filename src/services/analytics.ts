/**
 * QTracker Canonical Analytics Engine
 * Source of Truth: QTracker Master PRD Section 7, 25, 26
 *
 * Rules:
 * - Derives all metrics strictly from raw persistent study_sessions.
 * - Always aggregates numerators and denominators first (weighted period accuracy).
 * - Exam is strictly optional (exam_id === null is the first-class "No Exam" category).
 * - Time-only sessions contribute to study time, sessions, and active days, but NEVER
 *   contribute fake question counts or fake accuracy percentages (retains null / N/A).
 * - Observational only: calculates facts and honest variance without unsolicited coaching.
 */

import type {
  StudySessionWithRelations,
  AnalyticsFilters,
  AnalyticsResult,
  TrendPoint,
  SubjectPerformance,
  ExamPerformance,
  SubjectExamBreakdown,
  PeriodComparison,
} from '@/types';
import {
  calculateAttempted,
  calculateOutcomeTotal,
  calculateAccuracy,
  calculateQuestionsPerHour,
  aggregatePeriodSummary,
} from '@/lib/metrics';

/**
 * Format a Date as YYYY-MM-DD using local calendar year, month, and day.
 */
export function formatYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string into a local midnight Date.
 */
export function parseYMD(ymd: string): Date {
  const [yearStr, monthStr, dayStr] = ymd.split('-');
  const year = Number(yearStr) || 2026;
  const month = Number(monthStr) || 1;
  const day = Number(dayStr) || 1;
  return new Date(year, month - 1, day);
}

/**
 * Add or subtract days from a Date without mutation.
 */
export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/**
 * Computes calendar date ranges for current and preceding comparison periods.
 */
export function computePeriodDateRanges(
  filters: AnalyticsFilters,
  referenceDate: Date = new Date()
): {
  currentStart?: string;
  currentEnd?: string;
  prevStart?: string;
  prevEnd?: string;
} {
  const today = formatYMD(referenceDate);

  if (filters.timeWindow === 'today') {
    const yesterday = formatYMD(addDays(referenceDate, -1));
    return {
      currentStart: today,
      currentEnd: today,
      prevStart: yesterday,
      prevEnd: yesterday,
    };
  }

  if (filters.timeWindow === '7d') {
    const start7 = formatYMD(addDays(referenceDate, -6));
    const prevEnd = formatYMD(addDays(referenceDate, -7));
    const prevStart = formatYMD(addDays(referenceDate, -13));
    return {
      currentStart: start7,
      currentEnd: today,
      prevStart,
      prevEnd,
    };
  }

  if (filters.timeWindow === '30d') {
    const start30 = formatYMD(addDays(referenceDate, -29));
    const prevEnd = formatYMD(addDays(referenceDate, -30));
    const prevStart = formatYMD(addDays(referenceDate, -59));
    return {
      currentStart: start30,
      currentEnd: today,
      prevStart,
      prevEnd,
    };
  }

  if (filters.timeWindow === 'custom' && filters.startDate && filters.endDate) {
    const start = parseYMD(filters.startDate);
    const end = parseYMD(filters.endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;

    const prevEnd = formatYMD(addDays(start, -1));
    const prevStart = formatYMD(addDays(start, -diffDays));

    return {
      currentStart: filters.startDate,
      currentEnd: filters.endDate,
      prevStart,
      prevEnd,
    };
  }

  // 'all_time'
  return {};
}

/**
 * Filters sessions according to date ranges and analytical dimensions.
 */
export function filterSessions(
  sessions: StudySessionWithRelations[],
  filters: AnalyticsFilters,
  referenceDate: Date = new Date()
): {
  current: StudySessionWithRelations[];
  previous: StudySessionWithRelations[] | null;
} {
  const ranges = computePeriodDateRanges(filters, referenceDate);

  const matchesDimensions = (session: StudySessionWithRelations): boolean => {
    // Subject filter
    if (filters.subjectId && filters.subjectId !== 'all') {
      if (session.subjectId !== filters.subjectId) {
        return false;
      }
    }

    // Exam filter
    if (filters.examId && filters.examId !== 'all') {
      if (filters.examId === 'no_exam') {
        if (session.examId !== null) return false;
      } else {
        if (session.examId !== filters.examId) return false;
      }
    }

    return true;
  };

  const current = sessions.filter((session) => {
    if (!matchesDimensions(session)) return false;

    if (ranges.currentStart && session.studyDate < ranges.currentStart) return false;
    if (ranges.currentEnd && session.studyDate > ranges.currentEnd) return false;

    return true;
  });

  let previous: StudySessionWithRelations[] | null = null;
  if (ranges.prevStart && ranges.prevEnd) {
    previous = sessions.filter((session) => {
      if (!matchesDimensions(session)) return false;

      if (session.studyDate < ranges.prevStart!) return false;
      if (session.studyDate > ranges.prevEnd!) return false;

      return true;
    });
  }

  return { current, previous };
}

/**
 * Calculates comparative difference between current and previous periods.
 */
export function calculateComparison(
  currentSessions: StudySessionWithRelations[],
  previousSessions: StudySessionWithRelations[] | null
): PeriodComparison {
  if (!previousSessions) {
    return {
      hasComparison: false,
      studyTimeChangePercent: null,
      accuracyChangePp: null,
      questionsChangePercent: null,
      sessionCountChange: null,
      activeDaysChange: null,
      previousSummary: null,
    };
  }

  const currentSummary = aggregatePeriodSummary(currentSessions);
  const previousSummary = aggregatePeriodSummary(previousSessions);

  // 1. Study time relative % change: ((current - prev) / prev) * 100
  let studyTimeChangePercent: number | null = null;
  if (previousSummary.totalStudyMinutes > 0) {
    const diff = currentSummary.totalStudyMinutes - previousSummary.totalStudyMinutes;
    studyTimeChangePercent = Number(
      ((diff / previousSummary.totalStudyMinutes) * 100).toFixed(1)
    );
  } else if (currentSummary.totalStudyMinutes === 0) {
    studyTimeChangePercent = 0;
  }

  // 2. Accuracy percentage-point change: current.accuracy - prev.accuracy
  let accuracyChangePp: number | null = null;
  if (
    currentSummary.metrics.accuracy !== null &&
    previousSummary.metrics.accuracy !== null
  ) {
    accuracyChangePp = Number(
      (currentSummary.metrics.accuracy - previousSummary.metrics.accuracy).toFixed(1)
    );
  }

  // 3. Attempted questions relative % change
  let questionsChangePercent: number | null = null;
  const currentAttempts = currentSummary.metrics.attempted;
  const prevAttempts = previousSummary.metrics.attempted;

  if (prevAttempts > 0) {
    questionsChangePercent = Number(
      (((currentAttempts - prevAttempts) / prevAttempts) * 100).toFixed(1)
    );
  } else if (currentAttempts === 0) {
    questionsChangePercent = 0;
  }

  // 4. Counts absolute difference
  const sessionCountChange = currentSummary.totalSessions - previousSummary.totalSessions;
  const activeDaysChange = currentSummary.activeStudyDays - previousSummary.activeStudyDays;

  return {
    hasComparison: true,
    studyTimeChangePercent,
    accuracyChangePp,
    questionsChangePercent,
    sessionCountChange,
    activeDaysChange,
    previousSummary,
  };
}

/**
 * Generates continuous calendar trend points across the selected timeframe.
 */
export function buildTrendPoints(
  sessions: StudySessionWithRelations[],
  filters: AnalyticsFilters,
  referenceDate: Date = new Date()
): TrendPoint[] {
  const ranges = computePeriodDateRanges(filters, referenceDate);

  // Group existing sessions by study date
  const sessionsByDate = new Map<string, StudySessionWithRelations[]>();
  for (const session of sessions) {
    const list = sessionsByDate.get(session.studyDate) ?? [];
    list.push(session);
    sessionsByDate.set(session.studyDate, list);
  }

  // Determine date sequence to render
  let dates: string[] = [];

  if (ranges.currentStart && ranges.currentEnd) {
    const start = parseYMD(ranges.currentStart);
    const end = parseYMD(ranges.currentEnd);
    let curr = start;

    while (curr <= end) {
      dates.push(formatYMD(curr));
      curr = addDays(curr, 1);
    }
  } else {
    // All time or open range: sort dates of recorded sessions
    const sortedDates = Array.from(sessionsByDate.keys()).sort();
    dates = sortedDates;
  }

  return dates.map((dateStr) => {
    const daySessions = sessionsByDate.get(dateStr) ?? [];
    const dateObj = parseYMD(dateStr);

    let studyMinutes = 0;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const s of daySessions) {
      studyMinutes += s.durationMinutes;
      if (s.correctQuestions != null) correct += s.correctQuestions;
      if (s.wrongQuestions != null) wrong += s.wrongQuestions;
      if (s.skippedQuestions != null) skipped += s.skippedQuestions;
    }

    const attempted = calculateAttempted(correct, wrong);
    const accuracy = calculateAccuracy(correct, attempted);
    const questionsPerHour = calculateQuestionsPerHour(attempted, studyMinutes);

    // Format concise readable label: e.g. "Mon" or "Oct 6"
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(dateObj);

    return {
      date: dateStr,
      label,
      studyMinutes,
      sessionCount: daySessions.length,
      attempted,
      correct,
      wrong,
      skipped,
      accuracy,
      questionsPerHour,
    };
  });
}

/**
 * Aggregates performance per subject.
 */
export function buildSubjectPerformance(
  sessions: StudySessionWithRelations[],
  totalStudyMinutes: number
): SubjectPerformance[] {
  const map = new Map<string, {
    subjectName: string;
    sessions: StudySessionWithRelations[];
  }>();

  for (const session of sessions) {
    const subId = session.subjectId;
    const subName = session.subject?.name || 'General Academic';
    const entry = map.get(subId) ?? { subjectName: subName, sessions: [] };
    entry.sessions.push(session);
    map.set(subId, entry);
  }

  const results: SubjectPerformance[] = [];

  for (const [subjectId, data] of map.entries()) {
    let studyMinutes = 0;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const s of data.sessions) {
      studyMinutes += s.durationMinutes;
      if (s.correctQuestions != null) correct += s.correctQuestions;
      if (s.wrongQuestions != null) wrong += s.wrongQuestions;
      if (s.skippedQuestions != null) skipped += s.skippedQuestions;
    }

    const attempted = calculateAttempted(correct, wrong);
    const accuracy = calculateAccuracy(correct, attempted);
    const questionsPerHour = calculateQuestionsPerHour(attempted, studyMinutes);
    const effortSharePercent = totalStudyMinutes > 0
      ? Number(((studyMinutes / totalStudyMinutes) * 100).toFixed(1))
      : 0;

    results.push({
      subjectId,
      subjectName: data.subjectName,
      studyMinutes,
      sessionCount: data.sessions.length,
      attempted,
      correct,
      wrong,
      skipped,
      accuracy,
      questionsPerHour,
      effortSharePercent,
    });
  }

  // Deterministic sorting: highest study time first, then alphabetically
  results.sort((a, b) => b.studyMinutes - a.studyMinutes || a.subjectName.localeCompare(b.subjectName));
  return results;
}

/**
 * Aggregates performance per exam stream, supporting first-class "No Exam".
 */
export function buildExamPerformance(
  sessions: StudySessionWithRelations[],
  totalStudyMinutes: number
): ExamPerformance[] {
  const map = new Map<string, {
    examId: string | null;
    examName: string;
    sessions: StudySessionWithRelations[];
  }>();

  for (const session of sessions) {
    const key = session.examId ?? 'NO_EXAM';
    const examName = session.examId ? (session.exam?.name || 'Academic Stream') : 'No Exam';
    const entry = map.get(key) ?? {
      examId: session.examId,
      examName,
      sessions: [],
    };
    entry.sessions.push(session);
    map.set(key, entry);
  }

  const results: ExamPerformance[] = [];

  for (const [, data] of map.entries()) {
    let studyMinutes = 0;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const s of data.sessions) {
      studyMinutes += s.durationMinutes;
      if (s.correctQuestions != null) correct += s.correctQuestions;
      if (s.wrongQuestions != null) wrong += s.wrongQuestions;
      if (s.skippedQuestions != null) skipped += s.skippedQuestions;
    }

    const attempted = calculateAttempted(correct, wrong);
    const accuracy = calculateAccuracy(correct, attempted);
    const questionsPerHour = calculateQuestionsPerHour(attempted, studyMinutes);
    const effortSharePercent = totalStudyMinutes > 0
      ? Number(((studyMinutes / totalStudyMinutes) * 100).toFixed(1))
      : 0;

    results.push({
      examId: data.examId,
      examName: data.examName,
      studyMinutes,
      sessionCount: data.sessions.length,
      attempted,
      correct,
      wrong,
      skipped,
      accuracy,
      questionsPerHour,
      effortSharePercent,
    });
  }

  results.sort((a, b) => b.studyMinutes - a.studyMinutes || a.examName.localeCompare(b.examName));
  return results;
}

/**
 * Aggregates performance across composite (Subject, Exam) pairs.
 */
export function buildSubjectExamBreakdown(
  sessions: StudySessionWithRelations[]
): SubjectExamBreakdown[] {
  const map = new Map<string, {
    subjectId: string;
    subjectName: string;
    examId: string | null;
    examName: string;
    sessions: StudySessionWithRelations[];
  }>();

  for (const session of sessions) {
    const key = `${session.subjectId}__${session.examId ?? 'NO_EXAM'}`;
    const subjectName = session.subject?.name || 'General';
    const examName = session.examId ? (session.exam?.name || 'Exam Stream') : 'No Exam';

    const entry = map.get(key) ?? {
      subjectId: session.subjectId,
      subjectName,
      examId: session.examId,
      examName,
      sessions: [],
    };
    entry.sessions.push(session);
    map.set(key, entry);
  }

  const results: SubjectExamBreakdown[] = [];

  for (const [, data] of map.entries()) {
    let studyMinutes = 0;
    let correct = 0;
    let wrong = 0;

    for (const s of data.sessions) {
      studyMinutes += s.durationMinutes;
      if (s.correctQuestions != null) correct += s.correctQuestions;
      if (s.wrongQuestions != null) wrong += s.wrongQuestions;
    }

    const attempted = calculateAttempted(correct, wrong);
    const accuracy = calculateAccuracy(correct, attempted);

    results.push({
      subjectId: data.subjectId,
      subjectName: data.subjectName,
      examId: data.examId,
      examName: data.examName,
      studyMinutes,
      sessionCount: data.sessions.length,
      attempted,
      correct,
      wrong,
      accuracy,
    });
  }

  results.sort(
    (a, b) =>
      a.subjectName.localeCompare(b.subjectName) ||
      b.studyMinutes - a.studyMinutes
  );
  return results;
}

/**
 * Canonical Master Function:
 * Transforms raw StudySession[] into structured, complete AnalyticsResult.
 */
export function computeAnalytics(
  sessions: StudySessionWithRelations[],
  filters: AnalyticsFilters,
  referenceDate: Date = new Date()
): AnalyticsResult {
  const { current, previous } = filterSessions(sessions, filters, referenceDate);

  const summary = aggregatePeriodSummary(current);
  const comparison = calculateComparison(current, previous);
  const trendPoints = buildTrendPoints(current, filters, referenceDate);
  const subjectBreakdown = buildSubjectPerformance(current, summary.totalStudyMinutes);
  const examBreakdown = buildExamPerformance(current, summary.totalStudyMinutes);
  const subjectExamBreakdown = buildSubjectExamBreakdown(current);

  let totalCorrect = 0;
  let totalWrong = 0;
  let totalSkipped = 0;

  for (const s of current) {
    if (s.correctQuestions != null) totalCorrect += s.correctQuestions;
    if (s.wrongQuestions != null) totalWrong += s.wrongQuestions;
    if (s.skippedQuestions != null) totalSkipped += s.skippedQuestions;
  }

  const totalOutcomeCount = calculateOutcomeTotal(totalCorrect, totalWrong, totalSkipped);
  const totalAttempted = calculateAttempted(totalCorrect, totalWrong);

  return {
    summary,
    comparison,
    trendPoints,
    subjectBreakdown,
    examBreakdown,
    subjectExamBreakdown,
    outcomeTotals: {
      correct: totalCorrect,
      wrong: totalWrong,
      skipped: totalSkipped,
      total: totalOutcomeCount,
    },
    hasAnySessions: current.length > 0,
    hasSufficientQuestionData: totalAttempted > 0 || totalOutcomeCount > 0,
    filteredSessions: current,
  };
}
