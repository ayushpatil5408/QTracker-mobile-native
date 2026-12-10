/**
 * QTracker Metric Calculation Engine
 * Source of Truth: QTracker Master PRD Section 7 & Section 25/26
 *
 * Rules:
 * 1. Attempted is strictly (correct + wrong). Skipped questions are NOT attempts.
 * 2. Period accuracy aggregates numerators and denominators first (weighted by attempts).
 * 3. 0 attempts yields null (represented as N/A in UI), NOT 0%.
 * 4. Duration is converted to hours for velocity calculations.
 */

import type {
  DerivedMetrics,
  StudySession,
  PeriodSummary,
  PurposeTotals,
} from '@/types';
import { isQuestionSession, resolveSessionBlocks } from './activityBlocks';

export interface RawQuestionCounts {
  correct?: number | null;
  wrong?: number | null;
  skipped?: number | null;
  target?: number | null;
  durationMinutes?: number | null;
}

/**
 * Calculates attempted questions = correct + wrong.
 */
export function calculateAttempted(correct: number = 0, wrong: number = 0): number {
  const safeCorrect = Math.max(0, correct || 0);
  const safeWrong = Math.max(0, wrong || 0);
  return safeCorrect + safeWrong;
}

/**
 * Calculates total question outcomes = correct + wrong + skipped.
 */
export function calculateOutcomeTotal(
  correct: number = 0,
  wrong: number = 0,
  skipped: number = 0
): number {
  const safeCorrect = Math.max(0, correct || 0);
  const safeWrong = Math.max(0, wrong || 0);
  const safeSkipped = Math.max(0, skipped || 0);
  return safeCorrect + safeWrong + safeSkipped;
}

/**
 * Calculates accuracy percentage: (correct / attempted) * 100.
 * Returns null if attempted === 0 (displays as N/A in the UI).
 */
export function calculateAccuracy(
  correct: number = 0,
  attempted: number = 0
): number | null {
  if (attempted <= 0) {
    return null;
  }
  const safeCorrect = Math.max(0, correct || 0);
  return Number(((safeCorrect / attempted) * 100).toFixed(1));
}

/**
 * Calculates attempt rate: (attempted / target) * 100.
 * Returns null if target is not specified or <= 0.
 */
export function calculateAttemptRate(
  attempted: number = 0,
  target?: number | null
): number | null {
  if (!target || target <= 0) {
    return null;
  }
  return Number(((attempted / target) * 100).toFixed(1));
}

/**
 * Calculates target completion percentage capped at 100%.
 * Returns null if target is not specified or <= 0.
 */
export function calculateTargetCompletion(
  attempted: number = 0,
  target?: number | null
): number | null {
  if (!target || target <= 0) {
    return null;
  }
  const raw = (attempted / target) * 100;
  return Number(Math.min(100, Math.max(0, raw)).toFixed(1));
}

/**
 * Calculates correct rate: (correct / target) * 100.
 * Returns null if target is not specified or <= 0.
 */
export function calculateCorrectRate(
  correct: number = 0,
  target?: number | null
): number | null {
  if (!target || target <= 0) {
    return null;
  }
  return Number(((correct / target) * 100).toFixed(1));
}

/**
 * Calculates wrong rate: (wrong / attempted) * 100.
 * Returns null if attempted === 0.
 */
export function calculateWrongRate(
  wrong: number = 0,
  attempted: number = 0
): number | null {
  if (attempted <= 0) {
    return null;
  }
  return Number(((wrong / attempted) * 100).toFixed(1));
}

/**
 * Calculates skip rate: (skipped / totalOutcomes) * 100.
 * Returns null if totalOutcomes === 0.
 */
export function calculateSkipRate(
  skipped: number = 0,
  totalOutcomes: number = 0
): number | null {
  if (totalOutcomes <= 0) {
    return null;
  }
  return Number(((skipped / totalOutcomes) * 100).toFixed(1));
}

/**
 * Calculates questions solved per hour: attempted / (durationMinutes / 60).
 * Returns null if durationMinutes <= 0 or attempted === 0.
 */
export function calculateQuestionsPerHour(
  attempted: number = 0,
  durationMinutes: number = 0
): number | null {
  if (durationMinutes <= 0 || attempted <= 0) {
    return null;
  }
  const hours = durationMinutes / 60;
  return Number((attempted / hours).toFixed(1));
}

/**
 * Calculates correct questions solved per hour: correct / (durationMinutes / 60).
 * Returns null if durationMinutes <= 0 or correct === 0.
 */
export function calculateCorrectQuestionsPerHour(
  correct: number = 0,
  durationMinutes: number = 0
): number | null {
  if (durationMinutes <= 0 || correct <= 0) {
    return null;
  }
  const hours = durationMinutes / 60;
  return Number((correct / hours).toFixed(1));
}

/**
 * Computes all derived metrics for a single study session or counts bag.
 */
export function computeMetrics(counts: RawQuestionCounts): DerivedMetrics {
  const correct = counts.correct ?? 0;
  const wrong = counts.wrong ?? 0;
  const skipped = counts.skipped ?? 0;
  const target = counts.target ?? null;
  const duration = counts.durationMinutes ?? 0;

  const attempted = calculateAttempted(correct, wrong);
  const questionOutcomeTotal = calculateOutcomeTotal(correct, wrong, skipped);

  return {
    attempted,
    questionOutcomeTotal,
    accuracy: calculateAccuracy(correct, attempted),
    attemptRate: calculateAttemptRate(attempted, target),
    targetCompletion: calculateTargetCompletion(attempted, target),
    correctRate: calculateCorrectRate(correct, target),
    wrongRate: calculateWrongRate(wrong, attempted),
    skipRate: calculateSkipRate(skipped, questionOutcomeTotal),
    questionsPerHour: calculateQuestionsPerHour(attempted, duration),
    correctQuestionsPerHour: calculateCorrectQuestionsPerHour(correct, duration),
  };
}

/**
 * Aggregates a list of study sessions into a PeriodSummary.
 * Strictly adheres to PRD Section 7.2:
 * Aggregate numerators and denominators first before computing rates!
 */
export function aggregatePeriodSummary(sessions: StudySession[]): PeriodSummary {
  let totalStudyMinutes = 0;
  let mcqMinutes = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalSkipped = 0;
  let totalTarget = 0;
  let hasAnyTarget = false;

  const purposeTotals: PurposeTotals = {
    mcq: 0,
    video: 0,
    notes: 0,
    revision: 0,
    custom: 0,
  };

  const uniqueDates = new Set<string>();

  for (const session of sessions) {
    totalStudyMinutes += session.durationMinutes;
    if (session.studyDate) {
      uniqueDates.add(session.studyDate);
    }

    const blocks = resolveSessionBlocks(session);
    for (const block of blocks) {
      const mins = Math.max(0, Math.round(block.minutes));
      purposeTotals[block.purpose] += mins;
      if (block.purpose === 'mcq') {
        mcqMinutes += mins;
      }
    }

    if (isQuestionSession(session)) {
      if (session.correctQuestions != null) totalCorrect += session.correctQuestions;
      if (session.wrongQuestions != null) totalWrong += session.wrongQuestions;
      if (session.skippedQuestions != null) totalSkipped += session.skippedQuestions;

      if (session.targetQuestions != null && session.targetQuestions > 0) {
        totalTarget += session.targetQuestions;
        hasAnyTarget = true;
      }
    }
  }

  const metrics = computeMetrics({
    correct: totalCorrect,
    wrong: totalWrong,
    skipped: totalSkipped,
    target: hasAnyTarget ? totalTarget : null,
    durationMinutes: mcqMinutes,
  });

  return {
    totalStudyMinutes,
    mcqMinutes,
    purposeTotals,
    totalSessions: sessions.length,
    activeStudyDays: uniqueDates.size,
    metrics,
  };
}
