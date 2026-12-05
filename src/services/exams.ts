import { getRepositories } from '@/data/repositories';
import type {
  Exam,
  EntityStatus,
  ServiceResult,
  CreateExamInput,
  UpdateExamInput,
} from '@/types';
import { formatErrorMessage } from './errors';

export async function listExams(options?: {
  status?: EntityStatus;
  userId?: string;
}): Promise<ServiceResult<Exam[]>> {
  try {
    const repos = await getRepositories();
    const exams = await repos.exams.list(options?.status);
    return { data: exams, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

export async function getExam(id: string): Promise<ServiceResult<Exam>> {
  try {
    const repos = await getRepositories();
    const exam = await repos.exams.getById(id);
    if (!exam) {
      return { data: null, error: 'Exam not found.' };
    }
    return { data: exam, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

export async function createExam(
  input: CreateExamInput
): Promise<ServiceResult<Exam>> {
  const trimmedName = input.name?.trim();
  if (!trimmedName) {
    return { data: null, error: 'Exam name cannot be empty.' };
  }

  try {
    const repos = await getRepositories();
    const exam = await repos.exams.create({
      name: trimmedName,
      status: input.status ?? 'active',
      targetDate: input.targetDate ?? null,
    });
    return { data: exam, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

export async function updateExam(
  id: string,
  input: UpdateExamInput
): Promise<ServiceResult<Exam>> {
  if (input.name !== undefined && !input.name.trim()) {
    return { data: null, error: 'Exam name cannot be empty.' };
  }

  try {
    const repos = await getRepositories();
    const exam = await repos.exams.update(id, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.targetDate !== undefined ? { targetDate: input.targetDate } : {}),
    });
    return { data: exam, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

export async function archiveExam(id: string): Promise<ServiceResult<Exam>> {
  return updateExam(id, { status: 'archived' });
}

export async function deleteExam(id: string): Promise<ServiceResult<void>> {
  try {
    const repos = await getRepositories();
    await repos.exams.delete(id);
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}
