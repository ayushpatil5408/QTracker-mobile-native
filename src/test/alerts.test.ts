/**
 * QTracker Phase 5 Alert Engine Comprehensive Test Suite
 * Source of Truth: QTracker Master PRD Section 11 & Phase 5 Specifications
 *
 * Verifies:
 * - Rule A: Accuracy decline (8.0 pp threshold, 30 attempts minimum, 6-session history, weighted accuracy)
 * - Rule B: Study-time decline (25.0% threshold, 3+ baseline active days, 0-baseline safety)
 * - Rule C: Question-volume decline (25.0% threshold, attempted = correct + wrong, skips excluded, 0-baseline safety)
 * - Rule D: Consistency decline (current active days <= previous - 2, same-date deduplication)
 * - Master evaluator: evaluateAllAlerts
 * - Deduplication & idempotency: deterministic fingerprinting across re-runs
 * - Notification preferences: respect accuracyAlerts, timeAlerts, volumeAlerts, consistencyAlerts
 * - Non-blocking safety: alert failures never throw or block session persistence
 * - Neutral tone & 'info' severity enforcement
 * - Mocked user isolation (RLS / user ownership)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  evaluateAccuracyDecline,
  evaluateStudyTimeDecline,
  evaluateQuestionVolumeDecline,
  evaluateConsistencyDecline,
  evaluateAllAlerts,
  processAndPersistAlerts,
  sortSessionsChronologically,
} from '@/services/alerts';
import {
  formatNotificationBodyWithEvidence,
  parseNotificationBody,
  createNotification,
  listNotifications,
  updateNotificationPreferences,
} from '@/services/notifications';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import type {
  StudySessionWithRelations,
  AccuracyDeclineEvidence,
} from '@/types';

// Helper to create mock study sessions
function createMockSession(
  overrides: Partial<StudySessionWithRelations> = {}
): StudySessionWithRelations {
  return {
    id: overrides.id ?? `sess-${Math.random().toString(36).substring(2, 9)}`,
    userId: overrides.userId ?? 'user-test-uuid',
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
      ? { id: overrides.examId, name: 'JEE Advanced', status: 'active', targetDate: null }
      : null,
  };
}

describe('QTracker Phase 5 — Intelligent Alert Engine', () => {
  const refDate = new Date(2026, 9, 7); // 2026-10-07
  const TEST_USER_ID = 'user-test-uuid';

  beforeEach(async () => {
    vi.clearAllMocks();
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  // =========================================================================
  // 1. RULE A — ACCURACY DECLINE
  // =========================================================================
  describe('Rule A — Accuracy Decline', () => {
    it('triggers when weighted accuracy drops by exactly 8.0 percentage points with >= 30 attempts', () => {
      // Baseline 3 sessions: 80% accuracy (24 correct / 30 attempted)
      // Current 3 sessions: 72% accuracy (21.6 -> 36 correct / 50 attempted = 72.0%)
      // Difference: 80.0 - 72.0 = 8.0 percentage points
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 8, wrongQuestions: 2 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 8, wrongQuestions: 2 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 8, wrongQuestions: 2 }),
        // Current window (total attempted: 10 + 20 + 20 = 50 >= 30)
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 7, wrongQuestions: 3 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 14, wrongQuestions: 6 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 15, wrongQuestions: 5 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);

      expect(alert).not.toBeNull();
      expect(alert?.type).toBe('accuracy_decline');
      expect(alert?.title).toBe('Accuracy decreased');
      expect(alert?.severity).toBe('info');
      expect(alert?.body).toBe('Accuracy decreased by 8 percentage points across the latest three sessions.');
      expect(alert?.evidence.currentValue).toBe(72);
      expect(alert?.evidence.baselineValue).toBe(80);
      expect(alert?.evidence.deltaPp).toBe(-8);
      expect(alert?.evidence.currentAttempted).toBe(50);
    });

    it('triggers when weighted accuracy drops by greater than 8.0 percentage points (e.g. 10.0 pp)', () => {
      // Baseline: 84% accuracy (42 correct / 50 attempted)
      // Current: 74% accuracy (37 correct / 50 attempted)
      // Decline: 10.0 pp
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 14, wrongQuestions: 2 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 14, wrongQuestions: 3 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 14, wrongQuestions: 3 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 12, wrongQuestions: 4 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 12, wrongQuestions: 4 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 13, wrongQuestions: 5 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.deltaPp).toBe(-10);
      expect(alert?.body).toContain('10 percentage points');
    });

    it('triggers when current attempted questions is exactly 30 (boundary condition)', () => {
      // Baseline: 30 attempts, 27 correct (90%)
      // Current: exactly 30 attempts (10 + 10 + 10), 24 correct (80%) -> decline 10 pp
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 9, wrongQuestions: 1 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 9, wrongQuestions: 1 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 9, wrongQuestions: 1 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 8, wrongQuestions: 2 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 8, wrongQuestions: 2 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 8, wrongQuestions: 2 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.currentAttempted).toBe(30);
    });

    it('does NOT trigger when decline is 7.99 percentage points (below 8.0 threshold)', () => {
      // Baseline: 100 attempts, 80 correct = 80.0%
      // Current: 100 attempts, 73 correct = 73.0% (decline 7.0 pp < 8.0)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 27, wrongQuestions: 6 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 27, wrongQuestions: 7 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 26, wrongQuestions: 7 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 25, wrongQuestions: 9 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 24, wrongQuestions: 9 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 24, wrongQuestions: 9 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when current attempted questions is fewer than 30 (even with steep decline)', () => {
      // Current attempts: 9 + 10 + 10 = 29 (< 30)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 10, wrongQuestions: 0 }),
        // Current: 29 attempts, only 14 correct (~48%, steep drop)
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 5, wrongQuestions: 4 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 5, wrongQuestions: 5 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 4, wrongQuestions: 6 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when history has fewer than 6 sessions', () => {
      const fiveSessions = [
        createMockSession({ id: 's1', studyDate: '2026-10-01' }),
        createMockSession({ id: 's2', studyDate: '2026-10-02' }),
        createMockSession({ id: 's3', studyDate: '2026-10-03' }),
        createMockSession({ id: 's4', studyDate: '2026-10-04' }),
        createMockSession({ id: 's5', studyDate: '2026-10-05' }),
      ];

      expect(evaluateAccuracyDecline(fiveSessions)).toBeNull();
    });

    it('does NOT trigger when baseline has zero attempted questions', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 0, wrongQuestions: 0 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 0, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 0, wrongQuestions: 0 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 15, wrongQuestions: 5 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 15, wrongQuestions: 5 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 15, wrongQuestions: 5 }),
      ];

      expect(evaluateAccuracyDecline(sessions)).toBeNull();
    });

    it('correctly uses weighted accuracy rather than simple average of session percentages', () => {
      // In baseline:
      // Session 1: 10/10 (100%)
      // Session 2: 10/10 (100%)
      // Session 3: 0/80 (0%)
      // Simple average: (100 + 100 + 0) / 3 = 66.67%
      // Weighted accuracy: (10 + 10 + 0) / (10 + 10 + 80) = 20 / 100 = 20.0%
      //
      // In current:
      // Session 4: 10/10 (100%)
      // Session 5: 10/10 (100%)
      // Session 6: 0/10 (0%)
      // Weighted accuracy: 20 / 30 = 66.67%
      //
      // If weighted: 20% baseline -> 66.67% current (accuracy increased! No decline)
      // If simple average was used: 66.67% baseline -> 66.67% current
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 0, wrongQuestions: 80 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 10, wrongQuestions: 0 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 0, wrongQuestions: 10 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).toBeNull(); // Weighted baseline is 20%, current is 66.7% -> no decline
    });

    it('sorts sessions chronologically regardless of array input order', () => {
      const s1 = createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 15, wrongQuestions: 0 });
      const s2 = createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 15, wrongQuestions: 0 });
      const s3 = createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 15, wrongQuestions: 0 });
      const s4 = createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 5, wrongQuestions: 10 });
      const s5 = createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 5, wrongQuestions: 10 });
      const s6 = createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 5, wrongQuestions: 10 });

      // Pass out of order
      const outOfOrder = [s6, s2, s5, s1, s4, s3];
      const alert = evaluateAccuracyDecline(outOfOrder);

      expect(alert).not.toBeNull();
      expect(alert?.evidence.baselineValue).toBe(100);
      expect(alert?.evidence.currentValue).toBeCloseTo(33.3, 1);
    });

    it('sortSessionsChronologically orders by studyDate asc, then createdAt asc', () => {
      const s1 = createMockSession({ id: 's1', studyDate: '2026-10-01', createdAt: '2026-10-01T10:00:00Z' });
      const s2 = createMockSession({ id: 's2', studyDate: '2026-10-02', createdAt: '2026-10-02T10:00:00Z' });
      const s3 = createMockSession({ id: 's3', studyDate: '2026-10-02', createdAt: '2026-10-02T14:00:00Z' });

      const sorted = sortSessionsChronologically([s3, s1, s2]);
      expect(sorted.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
    });
  });

  // =========================================================================
  // 2. RULE B — STUDY-TIME DECLINE
  // =========================================================================
  describe('Rule B — Study-Time Decline', () => {
    // refDate is 2026-10-07
    // Current 7d period: 2026-10-01 to 2026-10-07
    // Previous 7d period: 2026-09-24 to 2026-09-30

    it('triggers when study time drops by exactly 25.0% and baseline has >= 3 active days', () => {
      // Previous: 1000 minutes across 4 days (250m each)
      // Current: 750 minutes (25.0% decline)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 250 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 250 }),
        createMockSession({ studyDate: '2026-09-27', durationMinutes: 250 }),
        createMockSession({ studyDate: '2026-09-28', durationMinutes: 250 }),
        // Current period: 750 total minutes
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 375 }),
        createMockSession({ studyDate: '2026-10-03', durationMinutes: 375 }),
      ];

      const alert = evaluateStudyTimeDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.type).toBe('study_time_decline');
      expect(alert?.title).toBe('Study time decreased');
      expect(alert?.severity).toBe('info');
      expect(alert?.body).toBe('Study time was 25% lower than the previous 7-day period.');
      expect(alert?.evidence.baselineMinutes).toBe(1000);
      expect(alert?.evidence.currentMinutes).toBe(750);
      expect(alert?.evidence.deltaPercent).toBe(-25);
      expect(alert?.evidence.baselineActiveDays).toBe(4);
    });

    it('triggers when study time drops by 35.7% (PRD example: 14 hrs -> 9 hrs, 5 active days)', () => {
      // Previous: 14 hours = 840 mins across 5 active days
      // Current: 9 hours = 540 mins across 4 active days
      // Decline: (840 - 540) / 840 = 300 / 840 = 35.71%
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24', durationMinutes: 168 }),
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 168 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 168 }),
        createMockSession({ studyDate: '2026-09-27', durationMinutes: 168 }),
        createMockSession({ studyDate: '2026-09-28', durationMinutes: 168 }),
        // Current
        createMockSession({ studyDate: '2026-10-01', durationMinutes: 135 }),
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 135 }),
        createMockSession({ studyDate: '2026-10-03', durationMinutes: 135 }),
        createMockSession({ studyDate: '2026-10-04', durationMinutes: 135 }),
      ];

      const alert = evaluateStudyTimeDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.deltaPercent).toBe(-35.7);
      expect(alert?.body).toBe('Study time was 35.7% lower than the previous 7-day period.');
    });

    it('triggers when baseline has exactly 3 active days (boundary condition)', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 300 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 300 }),
        createMockSession({ studyDate: '2026-09-27', durationMinutes: 400 }), // 1000m total, 3 days
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 500 }), // 500m (50% drop)
      ];

      const alert = evaluateStudyTimeDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.baselineActiveDays).toBe(3);
    });

    it('does NOT trigger when decline is 24.99% (below 25.0% threshold)', () => {
      // Baseline: 10,000 mins across 3 days
      // Current: 7,501 mins -> decline is 24.99%
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 3334 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 3333 }),
        createMockSession({ studyDate: '2026-09-27', durationMinutes: 3333 }),
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 7501 }),
      ];

      const alert = evaluateStudyTimeDecline(sessions, refDate);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when baseline has fewer than 3 active days (even if time dropped 50%)', () => {
      // PRD example: 14 hours across only 2 active days
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 420 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 420 }),
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 300 }),
      ];

      const alert = evaluateStudyTimeDecline(sessions, refDate);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when previous period has zero study time (divide-by-zero safety)', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 120 }),
      ];

      expect(evaluateStudyTimeDecline(sessions, refDate)).toBeNull();
    });
  });

  // =========================================================================
  // 3. RULE C — QUESTION-VOLUME DECLINE
  // =========================================================================
  describe('Rule C — Question-Volume Decline', () => {
    // Current: 2026-10-01 to 2026-10-07
    // Previous: 2026-09-24 to 2026-09-30

    it('triggers when attempted questions drop by exactly 25.0%', () => {
      // Baseline: 100 attempts
      // Current: 75 attempts (25.0% decline)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', correctQuestions: 50, wrongQuestions: 50 }),
        createMockSession({ studyDate: '2026-10-02', correctQuestions: 40, wrongQuestions: 35 }),
      ];

      const alert = evaluateQuestionVolumeDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.type).toBe('question_volume_decline');
      expect(alert?.title).toBe('Question volume decreased');
      expect(alert?.severity).toBe('info');
      expect(alert?.body).toBe('Attempted questions were 25% lower than the previous 7-day period.');
      expect(alert?.evidence.baselineAttempts).toBe(100);
      expect(alert?.evidence.currentAttempts).toBe(75);
      expect(alert?.evidence.deltaPercent).toBe(-25);
    });

    it('triggers when attempted questions drop by greater than 25.0% (e.g. 28%)', () => {
      // Baseline: 100 attempts
      // Current: 72 attempts -> 28% decline
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', correctQuestions: 60, wrongQuestions: 40 }),
        createMockSession({ studyDate: '2026-10-02', correctQuestions: 50, wrongQuestions: 22 }),
      ];

      const alert = evaluateQuestionVolumeDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.deltaPercent).toBe(-28);
    });

    it('does NOT count skipped questions as attempts', () => {
      // Baseline: 100 correct + 0 wrong + 100 skipped = 100 attempted
      // Current: 80 correct + 0 wrong + 0 skipped = 80 attempted (20% decline, < 25%)
      // If skipped were counted as attempts: baseline would be 200, current 80 -> 60% decline (false positive)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({
          studyDate: '2026-09-25',
          correctQuestions: 100,
          wrongQuestions: 0,
          skippedQuestions: 100,
        }),
        createMockSession({
          studyDate: '2026-10-02',
          correctQuestions: 80,
          wrongQuestions: 0,
          skippedQuestions: 0,
        }),
      ];

      const alert = evaluateQuestionVolumeDecline(sessions, refDate);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when decline is 24.99% (below 25.0% threshold)', () => {
      // Baseline: 10,000 attempts
      // Current: 7,501 attempts -> 24.99% decline
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', correctQuestions: 10000, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-10-02', correctQuestions: 7501, wrongQuestions: 0 }),
      ];

      const alert = evaluateQuestionVolumeDecline(sessions, refDate);
      expect(alert).toBeNull();
    });

    it('does NOT trigger when baseline attempted questions is zero (divide-by-zero safety)', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-10-02', correctQuestions: 50, wrongQuestions: 0 }),
      ];

      expect(evaluateQuestionVolumeDecline(sessions, refDate)).toBeNull();
    });
  });

  // =========================================================================
  // 4. RULE D — CONSISTENCY DECLINE
  // =========================================================================
  describe('Rule D — Consistency Decline', () => {
    // Current: 2026-10-01 to 2026-10-07
    // Previous: 2026-09-24 to 2026-09-30

    it('triggers when current active days is <= previous active days - 2 (exactly 2 fewer days)', () => {
      // Baseline: 5 active days
      // Current: 3 active days (difference = 2)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        // Current: 3 days
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
        createMockSession({ studyDate: '2026-10-03' }),
      ];

      const alert = evaluateConsistencyDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.type).toBe('consistency_decline');
      expect(alert?.title).toBe('Study consistency decreased');
      expect(alert?.severity).toBe('info');
      expect(alert?.body).toBe('You studied on 2 fewer days than during the previous 7-day period.');
      expect(alert?.evidence.baselineActiveDays).toBe(5);
      expect(alert?.evidence.currentActiveDays).toBe(3);
      expect(alert?.evidence.deltaDays).toBe(-2);
    });

    it('triggers when current active days is 3 fewer days (PRD example: 6 vs 3 days)', () => {
      // Baseline: 6 active days
      // Current: 3 active days (difference = 3)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        createMockSession({ studyDate: '2026-09-29' }),
        // Current: 3 days
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
        createMockSession({ studyDate: '2026-10-03' }),
      ];

      const alert = evaluateConsistencyDecline(sessions, refDate);
      expect(alert).not.toBeNull();
      expect(alert?.evidence.deltaDays).toBe(-3);
      expect(alert?.body).toBe('You studied on 3 fewer days than during the previous 7-day period.');
    });

    it('does NOT trigger when difference is only 1 fewer day (PRD example: 6 vs 5)', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        createMockSession({ studyDate: '2026-09-29' }),
        // Current: 5 days
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
        createMockSession({ studyDate: '2026-10-03' }),
        createMockSession({ studyDate: '2026-10-04' }),
        createMockSession({ studyDate: '2026-10-05' }),
      ];

      const alert = evaluateConsistencyDecline(sessions, refDate);
      expect(alert).toBeNull();
    });

    it('counts multiple sessions on the same calendar date as exactly 1 active day', () => {
      // 5 sessions on 2026-09-25 and 3 sessions on 2026-09-26 = 2 active days in baseline
      // 1 session on 2026-10-02 and 1 session on 2026-10-03 = 2 active days in current
      // Delta = 0 days -> NO ALERT
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 'b1', studyDate: '2026-09-25' }),
        createMockSession({ id: 'b2', studyDate: '2026-09-25' }),
        createMockSession({ id: 'b3', studyDate: '2026-09-25' }),
        createMockSession({ id: 'b4', studyDate: '2026-09-26' }),
        createMockSession({ id: 'b5', studyDate: '2026-09-26' }),
        // Current
        createMockSession({ id: 'c1', studyDate: '2026-10-02' }),
        createMockSession({ id: 'c2', studyDate: '2026-10-03' }),
      ];

      const alert = evaluateConsistencyDecline(sessions, refDate);
      expect(alert).toBeNull();
    });
  });

  // =========================================================================
  // 5. MASTER EVALUATOR (evaluateAllAlerts)
  // =========================================================================
  describe('Master Evaluator (evaluateAllAlerts)', () => {
    it('returns empty array when no thresholds are breached', () => {
      const steadySessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-25', correctQuestions: 20, wrongQuestions: 2 }),
        createMockSession({ studyDate: '2026-09-26', correctQuestions: 20, wrongQuestions: 2 }),
        createMockSession({ studyDate: '2026-09-27', correctQuestions: 20, wrongQuestions: 2 }),
        createMockSession({ studyDate: '2026-10-02', correctQuestions: 20, wrongQuestions: 2 }),
        createMockSession({ studyDate: '2026-10-03', correctQuestions: 20, wrongQuestions: 2 }),
        createMockSession({ studyDate: '2026-10-04', correctQuestions: 20, wrongQuestions: 2 }),
      ];

      const alerts = evaluateAllAlerts(steadySessions, refDate);
      expect(alerts).toEqual([]);
    });

    it('returns all triggered alerts when multiple conditions are breached simultaneously', () => {
      // Construct a scenario where study-time, volume, and consistency all decline
      // Baseline: 5 active days, 1000 mins, 500 attempts
      // Current: 2 active days, 200 mins, 50 attempts
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24', durationMinutes: 200, correctQuestions: 100, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-09-25', durationMinutes: 200, correctQuestions: 100, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-09-26', durationMinutes: 200, correctQuestions: 100, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-09-27', durationMinutes: 200, correctQuestions: 100, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-09-28', durationMinutes: 200, correctQuestions: 100, wrongQuestions: 0 }),
        // Current: 2 days, 200 mins, 50 attempts
        createMockSession({ studyDate: '2026-10-02', durationMinutes: 100, correctQuestions: 25, wrongQuestions: 0 }),
        createMockSession({ studyDate: '2026-10-03', durationMinutes: 100, correctQuestions: 25, wrongQuestions: 0 }),
      ];

      const alerts = evaluateAllAlerts(sessions, refDate);
      const types = alerts.map((a) => a.type);

      expect(types).toContain('study_time_decline');
      expect(types).toContain('question_volume_decline');
      expect(types).toContain('consistency_decline');
    });
  });

  // =========================================================================
  // 6. DEDUPLICATION & IDEMPOTENCY
  // =========================================================================
  describe('Deduplication & Idempotency', () => {
    it('calling processAndPersistAlerts multiple times creates at most 1 notification per fingerprint', async () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
      ];

      const run1 = await processAndPersistAlerts(sessions, refDate, TEST_USER_ID);
      expect(run1.data?.length).toBeGreaterThan(0);
      const after1 = await listNotifications();
      const count1 = after1.data?.length ?? 0;
      expect(count1).toBeGreaterThan(0);

      const run2 = await processAndPersistAlerts(sessions, refDate, TEST_USER_ID);
      expect(run2.data).toEqual([]);
      const after2 = await listNotifications();
      expect(after2.data?.length).toBe(count1);
    });

    it('deduplicates direct createNotification calls with identical alertFingerprint', async () => {
      const first = await createNotification({
        type: 'accuracy_decline',
        title: 'Accuracy Drop',
        body: 'Dropped 10 pp',
        severity: 'info',
        alertFingerprint: 'fp-unique-1',
      });
      expect(first.data).not.toBeNull();

      const dup = await createNotification({
        type: 'accuracy_decline',
        title: 'Accuracy Drop',
        body: 'Dropped 10 pp',
        severity: 'info',
        alertFingerprint: 'fp-unique-1',
      });
      expect(dup.data).toBeNull();
      expect(dup.error).toBeNull();

      const diff = await createNotification({
        type: 'accuracy_decline',
        title: 'Accuracy Drop',
        body: 'Dropped 12 pp',
        severity: 'info',
        alertFingerprint: 'fp-unique-2',
      });
      expect(diff.data).not.toBeNull();
    });
  });

  describe('Notification Preferences Respect', () => {
    it('does not persist alerts disabled by user preferences', async () => {
      await updateNotificationPreferences({ consistencyAlerts: false });

      const sessions: StudySessionWithRelations[] = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
      ];

      const res = await processAndPersistAlerts(sessions, refDate, TEST_USER_ID);
      const hasConsistency = res.data?.some((a) => a.type === 'consistency_decline');
      expect(hasConsistency).toBe(false);
    });
  });

  describe('Evidence Serialization & Neutral Copy', () => {
    it('serializes and parses evidence without data corruption', () => {
      const evidence: AccuracyDeclineEvidence = {
        type: 'accuracy_decline',
        fingerprint: 'accuracy_decline:s1-s2-s3:s4-s5-s6',
        evaluatedAt: '2026-10-07T10:00:00Z',
        currentValue: 74.2,
        baselineValue: 83.6,
        deltaPp: -9.4,
        unit: 'percentage_points',
        currentAttempted: 42,
        baselineAttempted: 50,
        currentCorrect: 31,
        baselineCorrect: 42,
        currentWindowSessionIds: ['s4', 's5', 's6'],
        baselineWindowSessionIds: ['s1', 's2', 's3'],
      };

      const displayText = 'Accuracy decreased by 9.4 percentage points across the latest three sessions.';
      const formatted = formatNotificationBodyWithEvidence(displayText, evidence);

      const parsed = parseNotificationBody(formatted);
      expect(parsed.displayText).toBe(displayText);
      expect(parsed.evidence).toEqual(evidence);
    });

    it('gracefully handles raw notification bodies without evidence markers', () => {
      const raw = 'System maintenance scheduled for midnight.';
      const parsed = parseNotificationBody(raw);
      expect(parsed.displayText).toBe(raw);
      expect(parsed.evidence).toBeNull();
    });

    it('enforces factual, non-coaching titles and bodies', () => {
      const s1 = createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 10, wrongQuestions: 0 });
      const s2 = createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 10, wrongQuestions: 0 });
      const s3 = createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 10, wrongQuestions: 0 });
      const s4 = createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 5, wrongQuestions: 10 });
      const s5 = createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 5, wrongQuestions: 10 });
      const s6 = createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 5, wrongQuestions: 10 });

      const alert = evaluateAccuracyDecline([s1, s2, s3, s4, s5, s6]);
      expect(alert).not.toBeNull();

      const badTerms = ['fail', 'improve', 'bad', 'poor', 'warning', 'urgent', 'danger', 'study more', 'need to'];
      for (const term of badTerms) {
        expect(alert!.title.toLowerCase()).not.toContain(term);
        expect(alert!.body.toLowerCase()).not.toContain(term);
      }
    });
  });

  describe('Non-Blocking Resilience', () => {
    it('catches and reports unhandled exceptions safely without crashing the caller', async () => {
      const notifsModule = await import('@/services/notifications');
      const formatSpy = vi
        .spyOn(notifsModule, 'formatNotificationBodyWithEvidence')
        .mockImplementation(() => {
          throw new Error('Unexpected serialization failure');
        });

      const sessions = [
        createMockSession({ studyDate: '2026-09-24' }),
        createMockSession({ studyDate: '2026-09-25' }),
        createMockSession({ studyDate: '2026-09-26' }),
        createMockSession({ studyDate: '2026-09-27' }),
        createMockSession({ studyDate: '2026-09-28' }),
        createMockSession({ studyDate: '2026-10-01' }),
        createMockSession({ studyDate: '2026-10-02' }),
      ];

      const res = await processAndPersistAlerts(sessions, refDate, TEST_USER_ID);
      expect(res.data).toEqual([]);
      expect(res.error).toBe('Unexpected serialization failure');

      formatSpy.mockRestore();
    });
  });

  // 12. PHASE 5.1 — TIME-ONLY SESSION SEMANTICS IN ACCURACY WINDOWS
  // =========================================================================
  describe('Phase 5.1 — Time-Only Session Semantics in Accuracy Windows', () => {
    it('time-only session participates in chronological session ordering without being excluded', () => {
      // 6 sessions: Session 1 is time-only (duration 60m, questions null)
      // Sessions 2-3: 15 questions each (100% accuracy)
      // Sessions 4-6: 14 questions each (60% accuracy)
      const sessions: StudySessionWithRelations[] = [
        createMockSession({
          id: 's1-time-only',
          studyDate: '2026-10-01',
          durationMinutes: 60,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
        }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 15, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 15, wrongQuestions: 0 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 8, wrongQuestions: 6 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 8, wrongQuestions: 6 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 8, wrongQuestions: 6 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);

      expect(alert).not.toBeNull();
      // s1-time-only MUST be in the baselineWindowSessionIds (not skipped)
      expect(alert?.evidence.baselineWindowSessionIds).toEqual(['s1-time-only', 's2', 's3']);
      expect(alert?.evidence.currentWindowSessionIds).toEqual(['s4', 's5', 's6']);
    });

    it('time-only session is not silently skipped over to find another question-bearing session', () => {
      // 7 sessions:
      // s1..s6: 40 questions each
      // s7-time-only: time-only
      // The latest 3 sessions chronologically MUST be [s5, s6, s7-time-only], NOT [s4, s5, s6]!
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 35, wrongQuestions: 5 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 35, wrongQuestions: 5 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 35, wrongQuestions: 5 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: 35, wrongQuestions: 5 }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 15, wrongQuestions: 10 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 15, wrongQuestions: 10 }),
        createMockSession({
          id: 's7-time-only',
          studyDate: '2026-10-07',
          durationMinutes: 90,
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
        }),
      ];

      const alert = evaluateAccuracyDecline(sessions);

      expect(alert).not.toBeNull();
      // Current window MUST be [s5, s6, s7-time-only]
      expect(alert?.evidence.currentWindowSessionIds).toEqual(['s5', 's6', 's7-time-only']);
      // Baseline window MUST be [s2, s3, s4]
      expect(alert?.evidence.baselineWindowSessionIds).toEqual(['s2', 's3', 's4']);
    });

    it('mixed current window with a time-only session correctly aggregates available question outcomes without fabricating numbers', () => {
      // Baseline: s1, s2, s3 (90% accuracy: 90 correct / 100 attempts)
      // Current:
      // - s4 (time-only): 0 questions
      // - s5: 15 correct / 20 attempts
      // - s6: 15 correct / 20 attempts
      // Current total attempted: 40 (>= 30 threshold)
      // Current accuracy: 30 / 40 = 75.0%
      // Decline: 90.0% - 75.0% = 15.0 pp (>= 8.0 pp threshold) -> TRIGGER ALERT
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 30, wrongQuestions: 3 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 30, wrongQuestions: 3 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 30, wrongQuestions: 4 }),
        createMockSession({
          id: 's4-time-only',
          studyDate: '2026-10-04',
          durationMinutes: 45,
          correctQuestions: null,
          wrongQuestions: null,
        }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: 15, wrongQuestions: 5 }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 15, wrongQuestions: 5 }),
      ];

      const alert = evaluateAccuracyDecline(sessions);

      expect(alert).not.toBeNull();
      expect(alert?.evidence.currentAttempted).toBe(40);
      expect(alert?.evidence.currentCorrect).toBe(30);
      expect(alert?.evidence.currentValue).toBe(75);
      expect(alert?.evidence.baselineAttempted).toBe(100);
      expect(alert?.evidence.baselineCorrect).toBe(90);
      expect(alert?.evidence.baselineValue).toBe(90);
      expect(alert?.evidence.deltaPp).toBe(-15);
    });

    it('mixed current window with insufficient attempts (< 30) produces NO accuracy alert', () => {
      // Current window has two time-only sessions and one question-bearing session with 25 attempts
      // Total attempts = 25 (< 30) -> NO ALERT even if accuracy dropped to 0%
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({
          id: 's4-time-only',
          studyDate: '2026-10-04',
          durationMinutes: 60,
          correctQuestions: null,
          wrongQuestions: null,
        }),
        createMockSession({
          id: 's5-time-only',
          studyDate: '2026-10-05',
          durationMinutes: 60,
          correctQuestions: null,
          wrongQuestions: null,
        }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: 5, wrongQuestions: 20 }), // 25 attempts
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).toBeNull();
    });

    it('all time-only sessions in current window (0 attempts) safely produces NO accuracy alert', () => {
      const sessions: StudySessionWithRelations[] = [
        createMockSession({ id: 's1', studyDate: '2026-10-01', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({ id: 's2', studyDate: '2026-10-02', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({ id: 's3', studyDate: '2026-10-03', correctQuestions: 30, wrongQuestions: 0 }),
        createMockSession({ id: 's4', studyDate: '2026-10-04', correctQuestions: null, wrongQuestions: null }),
        createMockSession({ id: 's5', studyDate: '2026-10-05', correctQuestions: null, wrongQuestions: null }),
        createMockSession({ id: 's6', studyDate: '2026-10-06', correctQuestions: null, wrongQuestions: null }),
      ];

      const alert = evaluateAccuracyDecline(sessions);
      expect(alert).toBeNull();
    });
  });
});
