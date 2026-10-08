/**
 * QTracker Intelligent Alert Engine
 * Source of Truth: QTracker Master PRD Section 11 & Phase 5 Specifications
 *
 * Rules:
 * - Detects meaningful performance variances without coaching or advice.
 * - Rule A: Accuracy decline (latest 3 vs previous 3 sessions, >= 8 percentage points decline, >= 30 attempts).
 * - Rule B: Study-time decline (current 7d vs previous 7d, >= 25% lower, previous has >= 3 active days).
 * - Rule C: Question-volume decline (current 7d vs previous 7d, >= 25% lower, attempted = correct + wrong).
 * - Rule D: Consistency decline (current 7d vs previous 7d, current active days <= previous active days - 2).
 * - Deduplication: Uses deterministic evidence-based fingerprints to ensure idempotency.
 * - Non-blocking: Alert processing never prevents study sessions from being saved.
 */

import type {
  StudySessionWithRelations,
  AlertCandidate,
  AccuracyAlertCandidate,
  StudyTimeAlertCandidate,
  QuestionVolumeAlertCandidate,
  ConsistencyAlertCandidate,
  AccuracyDeclineEvidence,
  StudyTimeDeclineEvidence,
  QuestionVolumeDeclineEvidence,
  ConsistencyDeclineEvidence,
  ServiceResult,
} from '@/types';
import { formatYMD, addDays } from './analytics';
import {
  listNotifications,
  createNotification,
  getNotificationPreferences,
  formatNotificationBodyWithEvidence,
  parseNotificationBody,
} from './notifications';

/**
 * Sorts sessions chronologically by studyDate asc, then createdAt asc.
 */
export function sortSessionsChronologically(
  sessions: StudySessionWithRelations[]
): StudySessionWithRelations[] {
  return [...sessions].sort((a, b) => {
    if (a.studyDate !== b.studyDate) {
      return a.studyDate.localeCompare(b.studyDate);
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Rule A — Accuracy Decline
 *
 * Evaluates the latest 3 valid study sessions against the immediately preceding
 * 3-session baseline window.
 *
 * Time-Only Session Semantics:
 * - Time-only sessions (duration recorded, question counts null/missing) are valid
 *   chronological study sessions.
 * - They participate in chronological ordering and in the 3-session windows.
 * - Time-only sessions are NOT skipped over to find question-bearing sessions.
 * - Question counts are aggregated strictly from sessions in the window that have
 *   question data; no questions are fabricated for time-only sessions.
 * - If the selected current window has < 30 total attempted questions (e.g., due to
 *   time-only sessions), Rule A safely evaluates to null (NO ALERT).
 *
 * Trigger Requirements:
 * - At least 6 total chronological sessions in history.
 * - At least 30 attempted questions in the current 3-session window.
 * - At least 1 attempted question in the baseline 3-session window.
 * - Weighted accuracy decline >= 8.0 percentage points.
 */
export function evaluateAccuracyDecline(
  sessions: StudySessionWithRelations[]
): AccuracyAlertCandidate | null {
  const sorted = sortSessionsChronologically(sessions);

  if (sorted.length < 6) {
    return null;
  }

  const currentWindow = sorted.slice(-3);
  const baselineWindow = sorted.slice(-6, -3);

  // Aggregate current 3 sessions
  let currentCorrect = 0;
  let currentWrong = 0;
  for (const s of currentWindow) {
    if (s.correctQuestions != null) currentCorrect += s.correctQuestions;
    if (s.wrongQuestions != null) currentWrong += s.wrongQuestions;
  }
  const currentAttempted = currentCorrect + currentWrong;

  // Minimum attempts requirement
  if (currentAttempted < 30) {
    return null;
  }

  // Aggregate baseline 3 sessions
  let baselineCorrect = 0;
  let baselineWrong = 0;
  for (const s of baselineWindow) {
    if (s.correctQuestions != null) baselineCorrect += s.correctQuestions;
    if (s.wrongQuestions != null) baselineWrong += s.wrongQuestions;
  }
  const baselineAttempted = baselineCorrect + baselineWrong;

  if (baselineAttempted === 0) {
    return null;
  }

  // Weighted accuracy calculations
  const currentAccuracy = (currentCorrect / currentAttempted) * 100;
  const baselineAccuracy = (baselineCorrect / baselineAttempted) * 100;

  const rawDecline = baselineAccuracy - currentAccuracy;

  // Threshold: >= 8.0 percentage points decline
  if (rawDecline < 8.0) {
    return null;
  }

  const roundedDecline = Number(rawDecline.toFixed(1));
  const latestSession = currentWindow[currentWindow.length - 1];
  const relatedDate = latestSession?.studyDate || formatYMD(new Date());

  const currentWindowIds = currentWindow.map((s) => s.id);
  const baselineWindowIds = baselineWindow.map((s) => s.id);
  const fingerprint = `accuracy_decline:${baselineWindowIds.join('-')}:${currentWindowIds.join('-')}`;

  const evidence: AccuracyDeclineEvidence = {
    type: 'accuracy_decline',
    fingerprint,
    evaluatedAt: new Date().toISOString(),
    currentValue: Number(currentAccuracy.toFixed(1)),
    baselineValue: Number(baselineAccuracy.toFixed(1)),
    deltaPp: -roundedDecline,
    unit: 'percentage_points',
    currentAttempted,
    baselineAttempted,
    currentCorrect,
    baselineCorrect,
    currentWindowSessionIds: currentWindowIds,
    baselineWindowSessionIds: baselineWindowIds,
  };

  return {
    type: 'accuracy_decline',
    title: 'Accuracy decreased',
    body: `Accuracy decreased by ${roundedDecline} percentage points across the latest three sessions.`,
    severity: 'info',
    relatedDate,
    evidence,
  };
}

/**
 * Rule B — Study-Time Decline
 *
 * Compares current 7-day total study minutes with immediately preceding 7-day period.
 *
 * Trigger Requirements:
 * - Previous 7-day period has >= 3 active study days.
 * - Previous 7-day period has study time > 0 (prevents divide-by-zero).
 * - Total study time is >= 25.0% lower than the previous period.
 */
export function evaluateStudyTimeDecline(
  sessions: StudySessionWithRelations[],
  referenceDate: Date = new Date()
): StudyTimeAlertCandidate | null {
  const currentEnd = formatYMD(referenceDate);
  const currentStart = formatYMD(addDays(referenceDate, -6));
  const prevEnd = formatYMD(addDays(referenceDate, -7));
  const prevStart = formatYMD(addDays(referenceDate, -13));

  let currentMinutes = 0;
  let baselineMinutes = 0;

  const currentActiveDates = new Set<string>();
  const baselineActiveDates = new Set<string>();

  for (const s of sessions) {
    if (s.studyDate >= currentStart && s.studyDate <= currentEnd) {
      currentMinutes += s.durationMinutes;
      currentActiveDates.add(s.studyDate);
    } else if (s.studyDate >= prevStart && s.studyDate <= prevEnd) {
      baselineMinutes += s.durationMinutes;
      baselineActiveDates.add(s.studyDate);
    }
  }

  // Baseline requirement: >= 3 active study days in previous period
  const baselineActiveDays = baselineActiveDates.size;
  if (baselineActiveDays < 3) {
    return null;
  }

  // Zero-baseline safety
  if (baselineMinutes <= 0) {
    return null;
  }

  const rawDeclinePercent = ((baselineMinutes - currentMinutes) / baselineMinutes) * 100;

  // Threshold: >= 25.0% lower
  if (rawDeclinePercent < 25.0) {
    return null;
  }

  const roundedDecline = Number(rawDeclinePercent.toFixed(1));
  const fingerprint = `study_time_decline:${prevStart}_${prevEnd}:${currentStart}_${currentEnd}`;

  const evidence: StudyTimeDeclineEvidence = {
    type: 'study_time_decline',
    fingerprint,
    evaluatedAt: new Date().toISOString(),
    currentMinutes,
    baselineMinutes,
    deltaPercent: -roundedDecline,
    unit: 'percent',
    baselineActiveDays,
    currentActiveDays: currentActiveDates.size,
    currentPeriod: { start: currentStart, end: currentEnd },
    baselinePeriod: { start: prevStart, end: prevEnd },
  };

  return {
    type: 'study_time_decline',
    title: 'Study time decreased',
    body: `Study time was ${roundedDecline}% lower than the previous 7-day period.`,
    severity: 'info',
    relatedDate: currentEnd,
    evidence,
  };
}

/**
 * Rule C — Question-Volume Decline
 *
 * Compares current 7-day attempted questions with immediately preceding 7-day period.
 *
 * Trigger Requirements:
 * - Attempted = Correct + Wrong (Skipped questions are NOT attempts).
 * - Previous 7-day period has attempted questions > 0.
 * - Attempted questions are >= 25.0% lower than the previous period.
 */
export function evaluateQuestionVolumeDecline(
  sessions: StudySessionWithRelations[],
  referenceDate: Date = new Date()
): QuestionVolumeAlertCandidate | null {
  const currentEnd = formatYMD(referenceDate);
  const currentStart = formatYMD(addDays(referenceDate, -6));
  const prevEnd = formatYMD(addDays(referenceDate, -7));
  const prevStart = formatYMD(addDays(referenceDate, -13));

  let currentAttempts = 0;
  let baselineAttempts = 0;

  for (const s of sessions) {
    const attempts = (s.correctQuestions ?? 0) + (s.wrongQuestions ?? 0);
    if (s.studyDate >= currentStart && s.studyDate <= currentEnd) {
      currentAttempts += attempts;
    } else if (s.studyDate >= prevStart && s.studyDate <= prevEnd) {
      baselineAttempts += attempts;
    }
  }

  // Zero-baseline safety
  if (baselineAttempts <= 0) {
    return null;
  }

  const rawDeclinePercent = ((baselineAttempts - currentAttempts) / baselineAttempts) * 100;

  // Threshold: >= 25.0% lower
  if (rawDeclinePercent < 25.0) {
    return null;
  }

  const roundedDecline = Number(rawDeclinePercent.toFixed(1));
  const fingerprint = `question_volume_decline:${prevStart}_${prevEnd}:${currentStart}_${currentEnd}`;

  const evidence: QuestionVolumeDeclineEvidence = {
    type: 'question_volume_decline',
    fingerprint,
    evaluatedAt: new Date().toISOString(),
    currentAttempts,
    baselineAttempts,
    deltaPercent: -roundedDecline,
    unit: 'percent',
    currentPeriod: { start: currentStart, end: currentEnd },
    baselinePeriod: { start: prevStart, end: prevEnd },
  };

  return {
    type: 'question_volume_decline',
    title: 'Question volume decreased',
    body: `Attempted questions were ${roundedDecline}% lower than the previous 7-day period.`,
    severity: 'info',
    relatedDate: currentEnd,
    evidence,
  };
}

/**
 * Rule D — Consistency Decline
 *
 * Compares current 7-day active study days with immediately preceding 7-day period.
 *
 * Trigger Requirements:
 * - currentActiveDays <= baselineActiveDays - 2 (studied on at least 2 fewer days).
 */
export function evaluateConsistencyDecline(
  sessions: StudySessionWithRelations[],
  referenceDate: Date = new Date()
): ConsistencyAlertCandidate | null {
  const currentEnd = formatYMD(referenceDate);
  const currentStart = formatYMD(addDays(referenceDate, -6));
  const prevEnd = formatYMD(addDays(referenceDate, -7));
  const prevStart = formatYMD(addDays(referenceDate, -13));

  const currentActiveDates = new Set<string>();
  const baselineActiveDates = new Set<string>();

  for (const s of sessions) {
    if (s.studyDate >= currentStart && s.studyDate <= currentEnd) {
      currentActiveDates.add(s.studyDate);
    } else if (s.studyDate >= prevStart && s.studyDate <= prevEnd) {
      baselineActiveDates.add(s.studyDate);
    }
  }

  const currentActiveDays = currentActiveDates.size;
  const baselineActiveDays = baselineActiveDates.size;

  const deltaDays = baselineActiveDays - currentActiveDays;

  // Trigger: current active days <= previous active days - 2 (difference >= 2)
  if (deltaDays < 2) {
    return null;
  }

  const fingerprint = `consistency_decline:${prevStart}_${prevEnd}:${currentStart}_${currentEnd}`;

  const evidence: ConsistencyDeclineEvidence = {
    type: 'consistency_decline',
    fingerprint,
    evaluatedAt: new Date().toISOString(),
    currentActiveDays,
    baselineActiveDays,
    deltaDays: -deltaDays,
    unit: 'days',
    currentPeriod: { start: currentStart, end: currentEnd },
    baselinePeriod: { start: prevStart, end: prevEnd },
  };

  return {
    type: 'consistency_decline',
    title: 'Study consistency decreased',
    body: `You studied on ${deltaDays} fewer days than during the previous 7-day period.`,
    severity: 'info',
    relatedDate: currentEnd,
    evidence,
  };
}

/**
 * Evaluates all 4 canonical alert rules against session history.
 */
export function evaluateAllAlerts(
  sessions: StudySessionWithRelations[],
  referenceDate: Date = new Date()
): AlertCandidate[] {
  const candidates: AlertCandidate[] = [];

  const accCandidate = evaluateAccuracyDecline(sessions);
  if (accCandidate) candidates.push(accCandidate);

  const timeCandidate = evaluateStudyTimeDecline(sessions, referenceDate);
  if (timeCandidate) candidates.push(timeCandidate);

  const volCandidate = evaluateQuestionVolumeDecline(sessions, referenceDate);
  if (volCandidate) candidates.push(volCandidate);

  const constCandidate = evaluateConsistencyDecline(sessions, referenceDate);
  if (constCandidate) candidates.push(constCandidate);

  return candidates;
}

/**
 * Evaluates performance alerts, applies user preferences and fingerprint deduplication,
 * and persists any genuinely new notifications.
 *
 * Completely non-blocking and idempotent.
 */
export async function processAndPersistAlerts(
  sessions: StudySessionWithRelations[],
  referenceDate: Date = new Date(),
  explicitUserId?: string
): Promise<ServiceResult<AlertCandidate[]>> {
  try {
    const candidates = evaluateAllAlerts(sessions, referenceDate);
    if (candidates.length === 0) {
      return { data: [], error: null };
    }

    // 1. Fetch user notification preferences
    const prefsResult = await getNotificationPreferences(explicitUserId);
    const prefs = prefsResult.data;

    // Filter by preferences
    const eligibleCandidates = candidates.filter((c) => {
      if (!prefs) return true; // Default enabled
      if (c.type === 'accuracy_decline') return prefs.accuracyAlerts;
      if (c.type === 'study_time_decline') return prefs.timeAlerts;
      if (c.type === 'question_volume_decline') return prefs.volumeAlerts;
      if (c.type === 'consistency_decline') return prefs.consistencyAlerts;
      return true;
    });

    if (eligibleCandidates.length === 0) {
      return { data: [], error: null };
    }

    // 2. Fetch existing notifications to check for duplicates
    const notifsResult = await listNotifications({ userId: explicitUserId });
    const existingNotifs = notifsResult.data ?? [];

    const existingFingerprints = new Set<string>();

    for (const n of existingNotifs) {
      if (n.alertFingerprint) {
        existingFingerprints.add(n.alertFingerprint);
      } else {
        const parsed = parseNotificationBody(n.body);
        if (parsed.evidence?.fingerprint) {
          existingFingerprints.add(parsed.evidence.fingerprint);
        }
      }
    }

    // Filter candidates that are genuinely new.
    // Deterministic alert fingerprint is the sole alert identity.
    // (type, relatedDate) is metadata and does NOT suppress legitimate distinct observations.
    const newAlertsToPersist: AlertCandidate[] = [];

    for (const candidate of eligibleCandidates) {
      const fp = candidate.evidence.fingerprint;

      if (existingFingerprints.has(fp)) {
        continue; // Deduplicated by fingerprint
      }

      newAlertsToPersist.push(candidate);
    }

    // 3. Persist new alerts
    const persisted: AlertCandidate[] = [];

    for (const alert of newAlertsToPersist) {
      const fullBody = formatNotificationBodyWithEvidence(alert.body, alert.evidence);
      const res = await createNotification(
        {
          type: alert.type,
          title: alert.title,
          body: fullBody,
          severity: alert.severity,
          relatedDate: alert.relatedDate,
          alertFingerprint: alert.evidence.fingerprint,
        },
        explicitUserId
      );

      if (res.data) {
        persisted.push(alert);
      }
    }

    return { data: persisted, error: null };
  } catch (err) {
    // Non-blocking: return safe error response without throwing
    return {
      data: [],
      error: err instanceof Error ? err.message : 'Alert processing error',
    };
  }
}
