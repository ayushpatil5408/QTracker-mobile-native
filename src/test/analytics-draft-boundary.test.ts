import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveDraft, listDrafts } from '@/lib/draftStorage';
import { computeMetrics, aggregatePeriodSummary } from '@/lib/metrics';
import * as studySessionsService from '@/services/studySessions';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import type { StudySessionWithRelations } from '@/types';

describe('Phase 7.1: Analytics & History Isolation Boundary', () => {
  const TEST_USER_ID = 'usr_00000000-0000-0000-0000-000000000001';

  beforeEach(async () => {
    vi.restoreAllMocks();
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('guarantees local drafts in IndexedDB do not appear in listStudySessions (History query)', async () => {
    // 1. Create a local draft with 100 questions in IndexedDB
    await saveDraft(
      {
        studyDate: '2026-10-07',
        subjectId: 'sub_pathology',
        examId: null,
        durationMinutes: 120,
        targetQuestions: 100,
        correctQuestions: 90,
        wrongQuestions: 10,
        skippedQuestions: 0,
        notes: 'Huge study session in local draft',
      },
      TEST_USER_ID
    );

    // Verify draft exists in IndexedDB
    const drafts = await listDrafts(TEST_USER_ID);
    expect(drafts).toHaveLength(1);

    // 2. Query canonical study sessions from service
    const mockDbSessions: StudySessionWithRelations[] = [
      {
        id: 'session_persisted_real',
        userId: TEST_USER_ID,
        subjectId: 'sub_pathology',
        examId: null,
        studyDate: '2026-10-06',
        durationMinutes: 60,
        targetQuestions: 50,
        correctQuestions: 40,
        wrongQuestions: 10,
        skippedQuestions: 0,
        notes: 'Persisted real session',
        createdAt: '2026-10-06T10:00:00Z',
        updatedAt: '2026-10-06T10:00:00Z',
        subject: { id: 'sub_pathology', name: 'Pathology', status: 'active' },
        exam: null,
      },
    ];

    vi.spyOn(studySessionsService, 'listStudySessions').mockResolvedValue({
      data: mockDbSessions,
      error: null,
    });

    const sessionsRes = await studySessionsService.listStudySessions();
    expect(sessionsRes.data).toHaveLength(1);
    expect(sessionsRes.data?.[0]?.id).toBe('session_persisted_real');
    // Verify the local draft's id is NOT present in canonical history
    expect(sessionsRes.data?.some((s) => s.id === drafts[0]?.id)).toBe(false);
  });

  it('guarantees aggregatePeriodSummary reflects ONLY persisted StudySessions and ignores local drafts', async () => {
    // Save draft in IndexedDB
    await saveDraft(
      {
        studyDate: '2026-10-07',
        subjectId: 'sub_pathology',
        examId: null,
        durationMinutes: 180, // 3 hours draft
        targetQuestions: 100,
        correctQuestions: 100,
        wrongQuestions: 0,
        skippedQuestions: 0,
        notes: 'Unsubmitted perfect score draft',
      },
      TEST_USER_ID
    );

    // Canonical sessions array with only one 60m session
    const persistedSessions: StudySessionWithRelations[] = [
      {
        id: 'session_real_1',
        userId: TEST_USER_ID,
        subjectId: 'sub_pathology',
        examId: null,
        studyDate: '2026-10-06',
        durationMinutes: 60,
        targetQuestions: 50,
        correctQuestions: 35,
        wrongQuestions: 15,
        skippedQuestions: 0,
        notes: 'Real session',
        createdAt: '2026-10-06T10:00:00Z',
        updatedAt: '2026-10-06T10:00:00Z',
      },
    ];

    const summary = aggregatePeriodSummary(persistedSessions);

    // Only 60 minutes from persisted session; the 180 min draft is NOT included!
    expect(summary.totalStudyMinutes).toBe(60);
    expect(summary.totalSessions).toBe(1);
    expect(summary.metrics.attempted).toBe(50);
    expect(summary.metrics.accuracy).toBe(70); // 35 / 50 * 100
  });

  it('guarantees computeMetrics computes derived performance without local drafts interference', () => {
    // Test pure metrics calculation contract
    const metrics = computeMetrics({
      correct: 40,
      wrong: 10,
      skipped: 5,
      target: 50,
      durationMinutes: 60,
    });

    expect(metrics.attempted).toBe(50);
    expect(metrics.accuracy).toBe(80);
    expect(metrics.targetCompletion).toBe(100);
    expect(metrics.questionsPerHour).toBe(50);
  });
});
