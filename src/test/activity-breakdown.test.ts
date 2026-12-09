import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import { createSubject, createStudySession, listStudySessions } from '@/services';
import { buildActivityBreakdown, getActivityMeta } from '@/lib/activityBreakdown';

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
});
