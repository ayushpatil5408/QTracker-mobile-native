import { getRepositories } from '@/data/repositories';
import type {
  Subject,
  EntityStatus,
  ServiceResult,
  CreateSubjectInput,
  UpdateSubjectInput,
} from '@/types';
import { formatErrorMessage } from './errors';

export async function listSubjects(options?: {
  status?: EntityStatus;
  userId?: string;
}): Promise<ServiceResult<Subject[]>> {
  try {
    const repos = await getRepositories();
    const subjects = await repos.subjects.list(options?.status);
    return { data: subjects, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

export async function getSubject(
  id: string
): Promise<ServiceResult<Subject>> {
  try {
    const repos = await getRepositories();
    const subject = await repos.subjects.getById(id);
    if (!subject) {
      return { data: null, error: 'Subject not found.' };
    }
    return { data: subject, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

export async function createSubject(
  input: CreateSubjectInput
): Promise<ServiceResult<Subject>> {
  const trimmedName = input.name?.trim();
  if (!trimmedName) {
    return { data: null, error: 'Subject name cannot be empty.' };
  }

  try {
    const repos = await getRepositories();
    const subject = await repos.subjects.create({
      name: trimmedName,
      status: input.status ?? 'active',
    });
    return { data: subject, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

export async function updateSubject(
  id: string,
  input: UpdateSubjectInput
): Promise<ServiceResult<Subject>> {
  if (input.name !== undefined && !input.name.trim()) {
    return { data: null, error: 'Subject name cannot be empty.' };
  }

  try {
    const repos = await getRepositories();
    const subject = await repos.subjects.update(id, {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    });
    return { data: subject, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

export async function archiveSubject(
  id: string
): Promise<ServiceResult<Subject>> {
  return updateSubject(id, { status: 'archived' });
}

export async function deleteSubject(
  id: string
): Promise<ServiceResult<void>> {
  try {
    const repos = await getRepositories();
    const sessionCount = await repos.subjects.countSessions(id);
    if (sessionCount > 0) {
      return {
        data: null,
        error:
          'Cannot delete subject because historical study sessions still reference it. Archive the subject instead.',
      };
    }
    await repos.subjects.delete(id);
    return { data: null, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}
