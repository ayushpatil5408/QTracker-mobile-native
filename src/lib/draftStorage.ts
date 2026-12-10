import { getRepositories } from '@/data/repositories';
import {
  sumBlockMinutes,
  syncLegacyActivityFromBlocks,
} from '@/lib/activityBlocks';
import { generateUuid } from '@/lib/uuid';
import type { StudySessionDraft, StudySessionDraftInput } from '@/types/draft';

/**
 * Saves or updates a local study session draft in SQLite (`session_drafts`).
 * Drafts are strictly isolated from `study_sessions` and never affect Analytics/History.
 */
export async function saveDraft(
  input: StudySessionDraftInput,
  _userId?: string
): Promise<StudySessionDraft> {
  const repos = await getRepositories();
  const id = input.id?.trim() || `draft_${generateUuid()}`;
  const hasBlocks = Boolean(input.activityBlocks && input.activityBlocks.length > 0);
  const blocksToStore = hasBlocks
    ? input.activityBlocks!.map((b) => ({
        id: b.id?.trim() || generateUuid(),
        purpose: b.purpose,
        ...(b.purpose === 'custom'
          ? { customLabel: (b.customLabel ?? '').trim().slice(0, 40) }
          : {}),
        minutes: Number.isFinite(b.minutes) ? Math.max(0, Math.round(b.minutes)) : 0,
      }))
    : undefined;
  const synced = blocksToStore
    ? syncLegacyActivityFromBlocks(blocksToStore)
    : null;
  const durationMinutes = Number.isFinite(input.durationMinutes)
    ? Math.max(0, Math.round(input.durationMinutes))
    : blocksToStore
      ? sumBlockMinutes(blocksToStore)
      : 0;

  return repos.drafts.upsert({
    id,
    subjectId: input.subjectId ?? '',
    examId: input.examId ?? null,
    activityType: synced?.activityType ?? input.activityType ?? 'question_solving',
    activityLabel: synced ? synced.activityLabel : input.activityLabel ?? null,
    activityBlocks: blocksToStore,
    studyDate: input.studyDate,
    durationMinutes,
    targetQuestions: input.targetQuestions ?? null,
    correctQuestions: input.correctQuestions ?? null,
    wrongQuestions: input.wrongQuestions ?? null,
    skippedQuestions: input.skippedQuestions ?? null,
    notes: input.notes ?? '',
  });
}

export async function getDraft(
  draftId: string,
  _userId?: string
): Promise<StudySessionDraft | null> {
  if (!draftId?.trim()) return null;
  const repos = await getRepositories();
  return repos.drafts.getById(draftId);
}

export async function getLatestDraft(
  _userId?: string
): Promise<StudySessionDraft | null> {
  const repos = await getRepositories();
  return repos.drafts.getLatest();
}

export async function listDrafts(
  _userId?: string
): Promise<StudySessionDraft[]> {
  const repos = await getRepositories();
  return repos.drafts.list();
}

export async function deleteDraft(
  draftId: string,
  _userId?: string
): Promise<boolean> {
  if (!draftId?.trim()) return false;
  const repos = await getRepositories();
  await repos.drafts.delete(draftId);
  return true;
}

export async function clearUserDrafts(_userId?: string): Promise<number> {
  const repos = await getRepositories();
  const existing = await repos.drafts.list();
  await repos.drafts.clearAll();
  return existing.length;
}
