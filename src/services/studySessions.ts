import { getRepositories } from '@/data/repositories';
import {
  hasAnyQuestionCounts,
  legacyToBlocks,
  normalizeActivityBlocks,
  sumBlockMinutes,
  syncLegacyActivityFromBlocks,
  validateActivityBlocks,
} from '@/lib/activityBlocks';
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

  let finalDurationMinutes: number;
  let finalBlocks = input.activityBlocks;
  let finalActivityType = input.activityType ?? 'question_solving';
  let finalActivityLabel = input.activityLabel?.trim() || null;

  if (input.activityBlocks !== undefined) {
    const blockError = validateActivityBlocks(input.activityBlocks, {
      targetQuestions: input.targetQuestions,
      correctQuestions: input.correctQuestions,
      wrongQuestions: input.wrongQuestions,
      skippedQuestions: input.skippedQuestions,
    });
    if (blockError) {
      return { data: null, error: blockError };
    }
    const normalized = normalizeActivityBlocks(input.activityBlocks);
    const blocksSum = sumBlockMinutes(normalized);
    if (
      input.durationMinutes !== undefined &&
      input.durationMinutes > 0 &&
      Math.round(input.durationMinutes) !== blocksSum
    ) {
      return {
        data: null,
        error: `Duration (${Math.round(input.durationMinutes)}m) does not match the sum of activity blocks (${blocksSum}m).`,
      };
    }
    finalBlocks = normalized;
    finalDurationMinutes = blocksSum;
    const synced = syncLegacyActivityFromBlocks(normalized);
    finalActivityType = synced.activityType;
    finalActivityLabel = synced.activityLabel;
  } else {
    if (!input.durationMinutes || input.durationMinutes <= 0) {
      return { data: null, error: 'Duration must be greater than zero minutes.' };
    }
    finalDurationMinutes = Math.round(input.durationMinutes);
    finalBlocks = legacyToBlocks({
      durationMinutes: finalDurationMinutes,
      activityType: finalActivityType,
      activityLabel: finalActivityLabel,
      hasQuestionCounts: hasAnyQuestionCounts(input),
    });
  }

  try {
    const repos = await getRepositories();
    const session = await repos.studySessions.create({
      subjectId: input.subjectId,
      examId: input.examId ?? null,
      activityType: finalActivityType,
      activityLabel: finalActivityLabel,
      activityBlocks: finalBlocks,
      studyDate: input.studyDate,
      durationMinutes: finalDurationMinutes,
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
    const existing = await repos.studySessions.getById(id);

    const patch: UpdateStudySessionInput = {
      ...input,
      ...(input.durationMinutes !== undefined
        ? { durationMinutes: Math.round(input.durationMinutes) }
        : {}),
      ...(input.notes !== undefined
        ? { notes: input.notes?.trim() || null }
        : {}),
    };

    if (input.activityBlocks !== undefined) {
      const mergedCounts = {
        targetQuestions:
          input.targetQuestions !== undefined
            ? input.targetQuestions
            : existing?.targetQuestions ?? null,
        correctQuestions:
          input.correctQuestions !== undefined
            ? input.correctQuestions
            : existing?.correctQuestions ?? null,
        wrongQuestions:
          input.wrongQuestions !== undefined
            ? input.wrongQuestions
            : existing?.wrongQuestions ?? null,
        skippedQuestions:
          input.skippedQuestions !== undefined
            ? input.skippedQuestions
            : existing?.skippedQuestions ?? null,
      };
      const blockError = validateActivityBlocks(input.activityBlocks, mergedCounts);
      if (blockError) {
        return { data: null, error: blockError };
      }
      const normalized = normalizeActivityBlocks(input.activityBlocks);
      const blocksSum = sumBlockMinutes(normalized);
      if (
        input.durationMinutes !== undefined &&
        Math.round(input.durationMinutes) !== blocksSum
      ) {
        return {
          data: null,
          error: `Duration (${Math.round(input.durationMinutes)}m) does not match the sum of activity blocks (${blocksSum}m).`,
        };
      }
      const synced = syncLegacyActivityFromBlocks(normalized);
      patch.activityBlocks = normalized;
      patch.durationMinutes = blocksSum;
      patch.activityType = synced.activityType;
      patch.activityLabel = synced.activityLabel;
    } else if (
      existing &&
      (input.durationMinutes !== undefined || input.activityType !== undefined)
    ) {
      const nextDuration =
        patch.durationMinutes ?? existing.durationMinutes;
      const nextType = input.activityType ?? existing.activityType;
      const nextLabel =
        input.activityLabel !== undefined
          ? input.activityLabel
          : existing.activityLabel;
      const hasCounts = hasAnyQuestionCounts({
        targetQuestions:
          input.targetQuestions !== undefined
            ? input.targetQuestions
            : existing.targetQuestions,
        correctQuestions:
          input.correctQuestions !== undefined
            ? input.correctQuestions
            : existing.correctQuestions,
        wrongQuestions:
          input.wrongQuestions !== undefined
            ? input.wrongQuestions
            : existing.wrongQuestions,
        skippedQuestions:
          input.skippedQuestions !== undefined
            ? input.skippedQuestions
            : existing.skippedQuestions,
      });
      if (!existing.activityBlocks || existing.activityBlocks.length <= 1) {
        patch.activityBlocks = legacyToBlocks({
          durationMinutes: nextDuration,
          activityType: nextType,
          activityLabel: nextLabel,
          hasQuestionCounts: hasCounts,
        });
      }
    }

    const updated = await repos.studySessions.update(id, patch);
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
