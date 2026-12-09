import { getRepositories } from '@/data/repositories';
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
  return repos.drafts.upsert({
    id,
    subjectId: input.subjectId ?? '',
    examId: input.examId ?? null,
    activityType: input.activityType ?? 'question_solving',
    activityLabel: input.activityLabel ?? null,
    studyDate: input.studyDate,
    durationMinutes: Number.isFinite(input.durationMinutes)
      ? Math.max(0, Math.round(input.durationMinutes))
      : 0,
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
