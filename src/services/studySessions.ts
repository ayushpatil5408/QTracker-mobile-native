import { getRepositories } from '@/data/repositories';
import type {
  StudySession,
  StudySessionWithRelations,
  SessionFilter,
  ServiceResult,
  CreateStudySessionInput,
  UpdateStudySessionInput,
} from '@/types';
import { formatErrorMessage } from './errors';

export async function listStudySessions(
  filter?: SessionFilter
): Promise<ServiceResult<StudySessionWithRelations[]>> {
  try {
    const repos = await getRepositories();
    const sessions = await repos.studySessions.list({ filters: filter });
    return { data: sessions, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

export async function getStudySession(
  id: string
): Promise<ServiceResult<StudySessionWithRelations>> {
  try {
    const repos = await getRepositories();
    const session = await repos.studySessions.getById(id);
    if (!session) {
      return { data: null, error: 'Study session not found.' };
    }
    return { data: session, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

export async function createStudySession(
  input: CreateStudySessionInput
): Promise<ServiceResult<StudySession>> {
  if (!input.subjectId) {
    return { data: null, error: 'A valid subject is required.' };
  }
  if (!input.studyDate) {
    return { data: null, error: 'Study date is required.' };
  }
  if (!input.durationMinutes || input.durationMinutes <= 0) {
    return { data: null, error: 'Duration must be greater than zero minutes.' };
  }
  if (input.targetQuestions != null && input.targetQuestions < 0) {
    return { data: null, error: 'Target questions cannot be negative.' };
  }
  if (input.correctQuestions != null && input.correctQuestions < 0) {
    return { data: null, error: 'Correct questions cannot be negative.' };
  }
  if (input.wrongQuestions != null && input.wrongQuestions < 0) {
    return { data: null, error: 'Wrong questions cannot be negative.' };
  }
  if (input.skippedQuestions != null && input.skippedQuestions < 0) {
    return { data: null, error: 'Skipped questions cannot be negative.' };
  }

  const totalOutcomes =
    (input.correctQuestions ?? 0) +
    (input.wrongQuestions ?? 0) +
    (input.skippedQuestions ?? 0);
  if (
    input.targetQuestions != null &&
    totalOutcomes > input.targetQuestions
  ) {
    return {
      data: null,
      error:
        'Total questions (correct + wrong + skipped) cannot exceed target questions.',
    };
  }

  try {
    const repos = await getRepositories();
    const session = await repos.studySessions.create({
      subjectId: input.subjectId,
      examId: input.examId ?? null,
      activityType: input.activityType ?? 'question_solving',
      activityLabel: input.activityLabel?.trim() || null,
      studyDate: input.studyDate,
      durationMinutes: Math.round(input.durationMinutes),
      targetQuestions: input.targetQuestions ?? null,
      correctQuestions: input.correctQuestions ?? null,
      wrongQuestions: input.wrongQuestions ?? null,
      skippedQuestions: input.skippedQuestions ?? null,
      notes: input.notes?.trim() || null,
    });
    return { data: session, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

export async function updateStudySession(
  id: string,
  input: UpdateStudySessionInput
): Promise<ServiceResult<StudySessionWithRelations>> {
  if (input.studyDate !== undefined && !input.studyDate.trim()) {
    return { data: null, error: 'Study date is required.' };
  }
  if (input.durationMinutes !== undefined && input.durationMinutes <= 0) {
    return { data: null, error: 'Duration must be greater than zero minutes.' };
  }
  if (input.targetQuestions != null && input.targetQuestions < 0) {
    return { data: null, error: 'Target questions cannot be negative.' };
  }
  if (input.correctQuestions != null && input.correctQuestions < 0) {
    return { data: null, error: 'Correct questions cannot be negative.' };
  }
  if (input.wrongQuestions != null && input.wrongQuestions < 0) {
    return { data: null, error: 'Wrong questions cannot be negative.' };
  }
  if (input.skippedQuestions != null && input.skippedQuestions < 0) {
    return { data: null, error: 'Skipped questions cannot be negative.' };
  }

  try {
    const repos = await getRepositories();
    const updated = await repos.studySessions.update(id, {
      ...input,
      ...(input.durationMinutes !== undefined
        ? { durationMinutes: Math.round(input.durationMinutes) }
        : {}),
      ...(input.notes !== undefined
        ? { notes: input.notes?.trim() || null }
        : {}),
    });
    const full = await repos.studySessions.getById(updated.id);
    return { data: full ?? updated, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

export async function deleteStudySession(
  id: string
): Promise<ServiceResult<void>> {
  if (!id || !id.trim()) {
    return { data: null, error: 'Session ID is required.' };
  }
  try {
    const repos = await getRepositories();
    await repos.studySessions.delete(id);
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}
