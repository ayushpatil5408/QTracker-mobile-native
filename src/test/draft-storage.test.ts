import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  saveDraft,
  getDraft,
  getLatestDraft,
  listDrafts,
  deleteDraft,
  clearUserDrafts,
} from '@/lib/draftStorage';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';

describe('SQLite Draft Storage & Recovery (Phase 4)', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('creates, retrieves, and updates a draft preserving id and createdAt', async () => {
    const created = await saveDraft({
      studyDate: '2026-12-05',
      subjectId: 'sub-1',
      examId: null,
      durationMinutes: 45,
      notes: 'Initial notes',
    });

    expect(created.id).toBeTruthy();
    expect(created.status).toBe('draft');
    expect(created.notes).toBe('Initial notes');

    const fetched = await getDraft(created.id);
    expect(fetched?.id).toBe(created.id);

    const updated = await saveDraft({
      id: created.id,
      studyDate: '2026-12-05',
      subjectId: 'sub-1',
      examId: null,
      durationMinutes: 60,
      notes: 'Updated notes',
    });

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.durationMinutes).toBe(60);
    expect(updated.notes).toBe('Updated notes');
  });

  it('lists drafts ordered by updatedAt descending and returns latest draft', async () => {
    const d1 = await saveDraft({
      studyDate: '2026-12-04',
      subjectId: 'sub-1',
      durationMinutes: 30,
      notes: 'First',
    });
    await new Promise((r) => setTimeout(r, 15));
    const d2 = await saveDraft({
      studyDate: '2026-12-05',
      subjectId: 'sub-2',
      durationMinutes: 50,
      notes: 'Second',
    });

    const list = await listDrafts();
    expect(list).toHaveLength(2);
    expect(list[0]?.id).toBe(d2.id);
    expect(list[1]?.id).toBe(d1.id);

    const latest = await getLatestDraft();
    expect(latest?.id).toBe(d2.id);
  });

  it('deletes a single draft and clears all drafts', async () => {
    const d1 = await saveDraft({
      studyDate: '2026-12-05',
      subjectId: 'sub-1',
      durationMinutes: 30,
    });
    await saveDraft({
      studyDate: '2026-12-05',
      subjectId: 'sub-2',
      durationMinutes: 40,
    });

    await deleteDraft(d1.id);
    expect(await getDraft(d1.id)).toBeNull();
    expect(await listDrafts()).toHaveLength(1);

    const cleared = await clearUserDrafts();
    expect(cleared).toBe(1);
    expect(await listDrafts()).toHaveLength(0);
  });
});
