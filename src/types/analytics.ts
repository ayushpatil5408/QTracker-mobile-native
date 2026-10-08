/**
 * QTracker Analytics Domain Types & Data Contracts
 * Source of Truth: QTracker Master PRD Section 7, 25, 26
 */

import type { PeriodSummary, StudySessionWithRelations } from '@/types';

export type AnalyticsTimeWindow = 'today' | '7d' | '30d' | 'custom' | 'all_time';

export interface AnalyticsFilters {
  timeWindow: AnalyticsTimeWindow;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  subjectId?: string | 'all';
  examId?: string | 'all' | 'no_exam';
}

/**
 * Single aggregated time point along a chronological trend.
 */
export interface TrendPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "Mon", "Oct 7"
  studyMinutes: number;
  sessionCount: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** Weighted accuracy for this point (null if attempted === 0) */
  accuracy: number | null;
  /** Attempted questions / (studyMinutes / 60) */
  questionsPerHour: number | null;
}

/**
 * Performance metrics aggregated for a specific subject.
 */
export interface SubjectPerformance {
  subjectId: string;
  subjectName: string;
  studyMinutes: number;
  sessionCount: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number | null;
  questionsPerHour: number | null;
  /** Proportion of total study time in current filtered period (0-100) */
  effortSharePercent: number;
}

/**
 * Performance metrics aggregated for an exam stream or "No Exam".
 */
export interface ExamPerformance {
  examId: string | null; // null represents "No Exam"
  examName: string;      // "No Exam" or exam name
  studyMinutes: number;
  sessionCount: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number | null;
  questionsPerHour: number | null;
  effortSharePercent: number;
}

/**
 * Composite breakdown across Subject and Exam dimensions.
 */
export interface SubjectExamBreakdown {
  subjectId: string;
  subjectName: string;
  examId: string | null;
  examName: string;
  studyMinutes: number;
  sessionCount: number;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number | null;
}

/**
 * Comparative trend context versus immediately preceding equivalent period.
 */
export interface PeriodComparison {
  hasComparison: boolean;
  /** Relative % change in study time: ((current - prev) / prev) * 100 */
  studyTimeChangePercent: number | null;
  /** Percentage points change in accuracy: current.accuracy - prev.accuracy */
  accuracyChangePp: number | null;
  /** Relative % change in attempted questions */
  questionsChangePercent: number | null;
  /** Absolute difference in session count */
  sessionCountChange: number | null;
  /** Absolute difference in active study days */
  activeDaysChange: number | null;
  /** Previous period's aggregate summary for detailed context */
  previousSummary: PeriodSummary | null;
}

/**
 * Top-level structured analytics output computed by the analytics engine.
 */
export interface AnalyticsResult {
  summary: PeriodSummary;
  comparison: PeriodComparison;
  trendPoints: TrendPoint[];
  subjectBreakdown: SubjectPerformance[];
  examBreakdown: ExamPerformance[];
  subjectExamBreakdown: SubjectExamBreakdown[];
  outcomeTotals: {
    correct: number;
    wrong: number;
    skipped: number;
    total: number;
  };
  hasAnySessions: boolean;
  hasSufficientQuestionData: boolean;
  filteredSessions: StudySessionWithRelations[];
}
