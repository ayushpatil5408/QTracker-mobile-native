import { describe, it, expect } from 'vitest';
import {
  calculateAttempted,
  calculateOutcomeTotal,
  calculateAccuracy,
  calculateTargetCompletion,
  calculateAttemptRate,
  calculateWrongRate,
  calculateSkipRate,
  calculateQuestionsPerHour,
  calculateCorrectQuestionsPerHour,
  computeMetrics,
  aggregatePeriodSummary,
} from '@/lib/metrics';
import type { StudySession } from '@/types';

describe('QTracker Analytics Calculation Engine (PRD Section 7 & 18.1)', () => {
  it('correctly calculates attempted = correct + wrong (PRD Section 7.1)', () => {
    // Skipped questions are NOT attempts
    expect(calculateAttempted(72, 18)).toBe(90);
    expect(calculateAttempted(0, 0)).toBe(0);
  });

  it('correctly calculates outcome total = correct + wrong + skipped', () => {
    expect(calculateOutcomeTotal(72, 18, 10)).toBe(100);
  });

  it('returns null (N/A) for accuracy when attempted is 0 (PRD Section 18.1)', () => {
    expect(calculateAccuracy(0, 0)).toBeNull();
  });

  it('tests individual calculation functions in isolation', () => {
    expect(calculateTargetCompletion(90, 100)).toBe(90.0);
    expect(calculateTargetCompletion(120, 100)).toBe(100.0); // capped at 100%
    expect(calculateTargetCompletion(50, 0)).toBeNull();

    expect(calculateAttemptRate(45, 50)).toBe(90.0);
    expect(calculateAttemptRate(45, 0)).toBeNull();

    expect(calculateWrongRate(18, 90)).toBe(20.0);
    expect(calculateWrongRate(0, 0)).toBeNull();

    expect(calculateSkipRate(10, 100)).toBe(10.0);
    expect(calculateSkipRate(0, 0)).toBeNull();

    expect(calculateQuestionsPerHour(60, 60)).toBe(60.0);
    expect(calculateQuestionsPerHour(30, 0)).toBeNull();

    expect(calculateCorrectQuestionsPerHour(45, 60)).toBe(45.0);
    expect(calculateCorrectQuestionsPerHour(0, 60)).toBeNull();
  });

  it('computes PRD benchmark test case: 100 target, 72 correct, 18 wrong, 10 skipped', () => {
    // PRD Section 18.1: 100 target, 72 correct, 18 wrong, 10 skipped
    // -> attempted 90, accuracy 80.0%, completion 90.0%
    const metrics = computeMetrics({
      target: 100,
      correct: 72,
      wrong: 18,
      skipped: 10,
      durationMinutes: 60,
    });

    expect(metrics.attempted).toBe(90);
    expect(metrics.questionOutcomeTotal).toBe(100);
    expect(metrics.accuracy).toBe(80.0);
    expect(metrics.targetCompletion).toBe(90.0);
    expect(metrics.attemptRate).toBe(90.0);
    expect(metrics.wrongRate).toBe(20.0);
    expect(metrics.skipRate).toBe(10.0);
    expect(metrics.questionsPerHour).toBe(90.0);
    expect(metrics.correctQuestionsPerHour).toBe(72.0);
  });

  it('handles target 0 gracefully with null for target-based percentages', () => {
    const metrics = computeMetrics({
      target: 0,
      correct: 25,
      wrong: 5,
      skipped: 0,
      durationMinutes: 30,
    });

    expect(metrics.targetCompletion).toBeNull();
    expect(metrics.attemptRate).toBeNull();
    expect(metrics.correctRate).toBeNull();
    expect(metrics.accuracy).toBe(83.3);
  });

  it('handles study time only with no questions correctly', () => {
    // Only study time, no questions: time metrics valid, question metrics null
    const metrics = computeMetrics({
      durationMinutes: 120,
      correct: 0,
      wrong: 0,
      skipped: 0,
      target: null,
    });

    expect(metrics.attempted).toBe(0);
    expect(metrics.accuracy).toBeNull();
    expect(metrics.questionsPerHour).toBeNull();
  });

  it('strictly aggregates period accuracy by weighting numerators and denominators (PRD Section 7.2)', () => {
    // Session A: 10 attempts, 10 correct (100% accuracy)
    // Session B: 100 attempts, 50 correct (50% accuracy)
    // Direct average would be (100 + 50) / 2 = 75% -> INCORRECT
    // True weighted: (10 + 50) / (10 + 100) = 60 / 110 = 54.5% -> CORRECT
    const sessions: StudySession[] = [
      {
        id: 's1',
        userId: 'u1',
        subjectId: 'physics',
        examId: null, // No exam
        studyDate: '2026-10-01',
        durationMinutes: 30,
        targetQuestions: 10,
        correctQuestions: 10,
        wrongQuestions: 0,
        skippedQuestions: 0,
        notes: null,
        createdAt: '2026-10-01T10:00:00Z',
        updatedAt: '2026-10-01T10:00:00Z',
      },
      {
        id: 's2',
        userId: 'u1',
        subjectId: 'physics',
        examId: 'neet_pg',
        studyDate: '2026-10-02',
        durationMinutes: 90,
        targetQuestions: 100,
        correctQuestions: 50,
        wrongQuestions: 50,
        skippedQuestions: 0,
        notes: null,
        createdAt: '2026-10-02T10:00:00Z',
        updatedAt: '2026-10-02T10:00:00Z',
      },
    ];

    const summary = aggregatePeriodSummary(sessions);

    expect(summary.totalStudyMinutes).toBe(120);
    expect(summary.totalSessions).toBe(2);
    expect(summary.activeStudyDays).toBe(2);
    expect(summary.metrics.attempted).toBe(110);
    expect(summary.metrics.accuracy).toBe(54.5);
  });

  it('computes total study time across all purposes, per-purpose totals, and MCQ-only velocity', () => {
    const sessions: StudySession[] = [
      // Mixed session: 60m video + 45m MCQ with 36 correct + 9 wrong (45 attempted)
      // Velocity must be 45 / (45 / 60) = 60.0 q/hr, NOT 45 / (105 / 60)!
      {
        id: 's-mixed',
        userId: 'u1',
        subjectId: 'physics',
        examId: null,
        studyDate: '2026-12-09',
        durationMinutes: 105,
        activityBlocks: [
          { id: 'b1', purpose: 'video', minutes: 60 },
          { id: 'b2', purpose: 'mcq', minutes: 45 },
        ],
        targetQuestions: 50,
        correctQuestions: 36,
        wrongQuestions: 9,
        skippedQuestions: 5,
        notes: null,
        createdAt: '2026-12-09T10:00:00Z',
        updatedAt: '2026-12-09T10:00:00Z',
      },
      // Non-MCQ session: 30m notes + 15m revision -> counts toward totalStudyMinutes, NOT velocity
      {
        id: 's-nonmcq',
        userId: 'u1',
        subjectId: 'physics',
        examId: null,
        studyDate: '2026-12-10',
        durationMinutes: 45,
        activityBlocks: [
          { id: 'b3', purpose: 'notes', minutes: 30 },
          { id: 'b4', purpose: 'revision', minutes: 15 },
        ],
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: null,
        createdAt: '2026-12-10T10:00:00Z',
        updatedAt: '2026-12-10T10:00:00Z',
      },
    ];

    const summary = aggregatePeriodSummary(sessions);

    expect(summary.totalStudyMinutes).toBe(150);
    expect(summary.mcqMinutes).toBe(45);
    expect(summary.purposeTotals).toEqual({
      mcq: 45,
      video: 60,
      notes: 30,
      revision: 15,
      custom: 0,
    });
    expect(summary.metrics.attempted).toBe(45);
    expect(summary.metrics.accuracy).toBe(80.0);
    expect(summary.metrics.targetCompletion).toBe(90.0);
    expect(summary.metrics.questionsPerHour).toBe(60.0);
    expect(summary.metrics.correctQuestionsPerHour).toBe(48.0);
  });

  it('returns null (N/A) for question metrics and velocity when there is no MCQ activity', () => {
    const sessions: StudySession[] = [
      {
        id: 's-vid',
        userId: 'u1',
        subjectId: 'chem',
        examId: null,
        studyDate: '2026-12-10',
        durationMinutes: 90,
        activityBlocks: [
          { id: 'b1', purpose: 'video', minutes: 60 },
          { id: 'b2', purpose: 'custom', customLabel: 'Diagrams', minutes: 30 },
        ],
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: null,
        createdAt: '2026-12-10T10:00:00Z',
        updatedAt: '2026-12-10T10:00:00Z',
      },
    ];

    const summary = aggregatePeriodSummary(sessions);

    expect(summary.totalStudyMinutes).toBe(90);
    expect(summary.mcqMinutes).toBe(0);
    expect(summary.metrics.attempted).toBe(0);
    expect(summary.metrics.accuracy).toBeNull();
    expect(summary.metrics.targetCompletion).toBeNull();
    expect(summary.metrics.questionsPerHour).toBeNull();
    expect(summary.metrics.correctQuestionsPerHour).toBeNull();
  });

  it('derives blocks on read for legacy sessions without activityBlocks', () => {
    const sessions: StudySession[] = [
      {
        id: 's-legacy-video',
        userId: 'u1',
        subjectId: 'bio',
        examId: null,
        activityType: 'video_lecture',
        studyDate: '2026-12-10',
        durationMinutes: 60,
        targetQuestions: null,
        correctQuestions: null,
        wrongQuestions: null,
        skippedQuestions: null,
        notes: null,
        createdAt: '2026-12-10T10:00:00Z',
        updatedAt: '2026-12-10T10:00:00Z',
      },
      {
        id: 's-legacy-mcq',
        userId: 'u1',
        subjectId: 'bio',
        examId: null,
        studyDate: '2026-12-10',
        durationMinutes: 30,
        targetQuestions: 30,
        correctQuestions: 24,
        wrongQuestions: 6,
        skippedQuestions: 0,
        notes: null,
        createdAt: '2026-12-10T10:00:00Z',
        updatedAt: '2026-12-10T10:00:00Z',
      },
    ];

    const summary = aggregatePeriodSummary(sessions);

    expect(summary.totalStudyMinutes).toBe(90);
    expect(summary.mcqMinutes).toBe(30);
    expect(summary.purposeTotals.video).toBe(60);
    expect(summary.purposeTotals.mcq).toBe(30);
    expect(summary.metrics.questionsPerHour).toBe(60.0);
  });

  it('always includes zeroed purposeTotals when no sessions are present', () => {
    const summary = aggregatePeriodSummary([]);

    expect(summary.totalStudyMinutes).toBe(0);
    expect(summary.mcqMinutes).toBe(0);
    expect(summary.purposeTotals).toEqual({
      mcq: 0,
      video: 0,
      notes: 0,
      revision: 0,
      custom: 0,
    });
  });
});
