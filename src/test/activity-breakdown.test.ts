import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { createSubject, createStudySession, listStudySessions } from '@/services';
import { buildActivityBreakdown, getActivityMeta } from '@/lib/activityBreakdown';
import { sessionHasActivityPurpose } from '@/lib/activityBlocks';

describe('Study Purpose / Activity Type & Combined Breakdown', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('persists video lectures, note making, MCQs, and custom purposes and computes combined breakdown', async () => {
    const sub = await createSubject({ name: 'Physics' });

    await createStudySession({
      subjectId: sub.data!.id,
      activityType: 'video_lecture',
      studyDate: '2026-12-09',
      durationMinutes: 90,
    });
    await createStudySession({
      subjectId: sub.data!.id,
      activityType: 'note_making',
      studyDate: '2026-12-09',
      durationMinutes: 60,
    });
    await createStudySession({
      subjectId: sub.data!.id,
      activityType: 'question_solving',
      studyDate: '2026-12-09',
      durationMinutes: 50,
      targetQuestions: 30,
      correctQuestions: 24,
      wrongQuestions: 6,
    });

    const sessions = (await listStudySessions()).data ?? [];
    expect(sessions).toHaveLength(3);

    const breakdown = buildActivityBreakdown(sessions);
    expect(breakdown).toHaveLength(3);
    expect(breakdown[0]?.activityType).toBe('video_lecture');
    expect(breakdown[0]?.totalMinutes).toBe(90);
    expect(breakdown[0]?.sharePercent).toBe(45);
    expect(breakdown[1]?.activityType).toBe('note_making');
    expect(breakdown[1]?.totalMinutes).toBe(60);
    expect(breakdown[1]?.sharePercent).toBe(30);
    expect(breakdown[2]?.activityType).toBe('question_solving');
    expect(breakdown[2]?.totalMinutes).toBe(50);
    expect(breakdown[2]?.sharePercent).toBe(25);
  });

  it('returns custom label when activityType is other', () => {
    const meta = getActivityMeta('other', 'Flashcards');
    expect(meta.displayLabel).toBe('Flashcards');
  });

  it('splits mixed multi-block sessions across purposes, includes custom, sums shares to 100%, and filters by block purpose', async () => {
    const sub = await createSubject({ name: 'Chemistry' });

    const mixed = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 105,
      activityBlocks: [
        { id: 'b1', purpose: 'video', minutes: 60 },
        { id: 'b2', purpose: 'mcq', minutes: 45 },
      ],
      targetQuestions: 30,
      correctQuestions: 25,
      wrongQuestions: 5,
    });
    expect(mixed.error).toBeNull();

    const customSess = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 95,
      activityBlocks: [
        { id: 'b3', purpose: 'custom', customLabel: 'Diagrams', minutes: 95 },
      ],
    });
    expect(customSess.error).toBeNull();

    const sessions = (await listStudySessions()).data ?? [];
    const breakdown = buildActivityBreakdown(sessions);

    expect(breakdown).toHaveLength(3);
    const byPurpose = new Map(breakdown.map((b) => [b.purpose, b]));

    expect(byPurpose.get('video')?.totalMinutes).toBe(60);
    expect(byPurpose.get('video')?.sessionCount).toBe(1);
    expect(byPurpose.get('mcq')?.totalMinutes).toBe(45);
    expect(byPurpose.get('mcq')?.sessionCount).toBe(1);
    expect(byPurpose.get('custom')?.totalMinutes).toBe(95);
    expect(byPurpose.get('custom')?.sessionCount).toBe(1);

    const totalShare = breakdown.reduce((acc, b) => acc + b.sharePercent, 0);
    expect(totalShare).toBeCloseTo(100, 1);

    const mixedSession = sessions.find((s) => s.id === mixed.data!.id)!;
    expect(sessionHasActivityPurpose(mixedSession, 'video')).toBe(true);
    expect(sessionHasActivityPurpose(mixedSession, 'mcq')).toBe(true);
    expect(sessionHasActivityPurpose(mixedSession, 'notes')).toBe(false);
  });
});
