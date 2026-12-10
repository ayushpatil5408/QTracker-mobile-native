/**
 * Pure History Filtering, Sorting, and Aggregation Engine
 * Adheres to Canonical Metric Engine principles:
 * - Weighted period accuracy
 * - Deterministic tie-breaking
 * - Strict optional exam preservation (No Exam is a first-class filter)
 * - Time-only sessions retain mathematically honest null / N/A states
 */

import type { StudySessionWithRelations } from '@/types';
import {
  calculateAttempted,
  calculateAccuracy,
  aggregatePeriodSummary,
} from '@/lib/metrics';
import { sessionHasActivityPurpose } from '@/lib/activityBlocks';
import { formatYMD, addDays } from '@/services/analytics';
import type {
  HistoryFilters,
  HistorySortConfig,
  HistorySummaryData,
} from './types';

/**
 * Filters canonical study sessions composably against all active filter parameters.
 */
export function filterHistorySessions(
  sessions: StudySessionWithRelations[],
  filters: HistoryFilters,
  referenceDate: Date = new Date()
): StudySessionWithRelations[] {
  const today = formatYMD(referenceDate);

  // Pre-calculate date boundaries
  let startDateBoundary: string | undefined;
  let endDateBoundary: string | undefined;

  if (filters.dateRange === 'today') {
    startDateBoundary = today;
    endDateBoundary = today;
  } else if (filters.dateRange === '7d') {
    startDateBoundary = formatYMD(addDays(referenceDate, -6));
    endDateBoundary = today;
  } else if (filters.dateRange === '30d') {
    startDateBoundary = formatYMD(addDays(referenceDate, -29));
    endDateBoundary = today;
  } else if (filters.dateRange === 'custom') {
    if (filters.customStartDate) startDateBoundary = filters.customStartDate;
    if (filters.customEndDate) endDateBoundary = filters.customEndDate;
  }

  const query = filters.searchQuery.trim().toLowerCase();

  return sessions.filter((session) => {
    // 1. Date filter
    if (startDateBoundary && session.studyDate < startDateBoundary) {
      return false;
    }
    if (endDateBoundary && session.studyDate > endDateBoundary) {
      return false;
    }

    // 2. Subject filter
    if (filters.subjectId !== 'all' && session.subjectId !== filters.subjectId) {
      return false;
    }

    // 3. Exam filter (First-class "no_exam" support)
    if (filters.examId === 'no_exam') {
      if (session.examId !== null) return false;
    } else if (filters.examId !== 'all') {
      if (session.examId !== filters.examId) return false;
    }

    // 4. Session characteristics filter
    const correct = session.correctQuestions ?? 0;
    const wrong = session.wrongQuestions ?? 0;
    const attempted = calculateAttempted(correct, wrong);
    const hasAnyQuestionInput =
      session.correctQuestions != null ||
      session.wrongQuestions != null ||
      session.skippedQuestions != null;

    if (filters.characteristic === 'time_only') {
      // Study time only: no attempted questions or zero question input
      if (attempted > 0 || (hasAnyQuestionInput && (session.correctQuestions !== null || session.wrongQuestions !== null))) {
        return false;
      }
    } else if (filters.characteristic === 'has_questions') {
      // Must have question activity
      if (attempted === 0 && !hasAnyQuestionInput) {
        return false;
      }
    } else if (filters.characteristic === 'has_target') {
      if (!session.targetQuestions || session.targetQuestions <= 0) {
        return false;
      }
    } else if (filters.characteristic === 'has_accuracy') {
      // Accuracy is only defined when attempted > 0
      if (attempted <= 0) {
        return false;
      }
    }

    // 4b. Activity Purpose filter
    if (filters.activityPurpose && filters.activityPurpose !== 'all') {
      if (!sessionHasActivityPurpose(session, filters.activityPurpose)) {
        return false;
      }
    }

    // 5. Search query filter (matches notes, subject name, exam name)
    if (query) {
      const matchSubject = session.subject?.name?.toLowerCase().includes(query);
      const matchExam = session.exam?.name?.toLowerCase().includes(query);
      const matchNotes = session.notes?.toLowerCase().includes(query);
      if (!matchSubject && !matchExam && !matchNotes) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Deterministically sorts history sessions with stable tie-breaking.
 * Tie-breaker hierarchy:
 * 1. Primary sort metric
 * 2. studyDate / createdAt (newest first)
 * 3. session.id (lexicographical)
 */
export function sortHistorySessions(
  sessions: StudySessionWithRelations[],
  sort: HistorySortConfig
): StudySessionWithRelations[] {
  const { field, direction } = sort;
  const isAsc = direction === 'asc';

  return [...sessions].sort((a, b) => {
    let comparison = 0;

    if (field === 'date') {
      comparison = a.studyDate.localeCompare(b.studyDate);
      if (comparison === 0) {
        comparison = (a.createdAt || '').localeCompare(b.createdAt || '');
      }
    } else if (field === 'duration') {
      comparison = a.durationMinutes - b.durationMinutes;
    } else if (field === 'attempted') {
      const aAtt = calculateAttempted(a.correctQuestions ?? 0, a.wrongQuestions ?? 0);
      const bAtt = calculateAttempted(b.correctQuestions ?? 0, b.wrongQuestions ?? 0);
      comparison = aAtt - bAtt;
    } else if (field === 'accuracy') {
      const aAtt = calculateAttempted(a.correctQuestions ?? 0, a.wrongQuestions ?? 0);
      const bAtt = calculateAttempted(b.correctQuestions ?? 0, b.wrongQuestions ?? 0);
      const aAcc = calculateAccuracy(a.correctQuestions ?? 0, aAtt);
      const bAcc = calculateAccuracy(b.correctQuestions ?? 0, bAtt);

      // Handle nulls: sort nulls to the bottom in desc order, to top in asc
      if (aAcc === null && bAcc === null) {
        comparison = 0;
      } else if (aAcc === null) {
        return isAsc ? -1 : 1;
      } else if (bAcc === null) {
        return isAsc ? 1 : -1;
      } else {
        comparison = aAcc - bAcc;
      }
    }

    // Apply ascending/descending modifier
    if (comparison !== 0) {
      return isAsc ? comparison : -comparison;
    }

    // 1st Tie-breaker: Newest study date first
    const dateTie = b.studyDate.localeCompare(a.studyDate);
    if (dateTie !== 0) return dateTie;

    // 2nd Tie-breaker: Newest createdAt first
    const createdTie = (b.createdAt || '').localeCompare(a.createdAt || '');
    if (createdTie !== 0) return createdTie;

    // Final Deterministic Tie-breaker: Session ID
    return a.id.localeCompare(b.id);
  });
}

/**
 * Computes canonical summary metrics for the filtered session dataset.
 * Uses aggregatePeriodSummary to preserve weighted accuracy without percent averaging.
 */
export function computeHistorySummary(
  sessions: StudySessionWithRelations[]
): HistorySummaryData {
  const summary = aggregatePeriodSummary(sessions);

  let totalCorrect = 0;
  let totalWrong = 0;
  let totalSkipped = 0;

  for (const s of sessions) {
    if (s.correctQuestions != null) totalCorrect += s.correctQuestions;
    if (s.wrongQuestions != null) totalWrong += s.wrongQuestions;
    if (s.skippedQuestions != null) totalSkipped += s.skippedQuestions;
  }

  return {
    totalSessions: summary.totalSessions,
    totalStudyMinutes: summary.totalStudyMinutes,
    activeStudyDays: summary.activeStudyDays,
    totalAttempted: summary.metrics.attempted,
    totalCorrect,
    totalWrong,
    totalSkipped,
    weightedAccuracy: summary.metrics.accuracy,
    questionsPerHour: summary.metrics.questionsPerHour,
  };
}
