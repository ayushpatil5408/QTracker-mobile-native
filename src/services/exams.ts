import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type {
  Exam,
  EntityStatus,
  ServiceResult,
  CreateExamInput,
  UpdateExamInput,
} from '@/types';
import { formatErrorMessage } from './errors';
import { requireAuthenticatedUserId, getAuthenticatedUserId } from './authContext';

type ExamRow = Database['public']['Tables']['exams']['Row'];

export function mapExamRowToDomain(row: ExamRow): Exam {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    status: row.status,
    targetDate: row.target_date,
    createdAt: row.created_at,
  };
}

/**
 * Lists exams for the authenticated user.
 * Optional filter by status ('active' | 'archived').
 */
export async function listExams(options?: {
  status?: EntityStatus;
  userId?: string;
}): Promise<ServiceResult<Exam[]>> {
  if (!isSupabaseConfigured()) {
    return { data: [], error: null };
  }

  const userId = await getAuthenticatedUserId(options?.userId);
  if (!userId) {
    return { data: [], error: null };
  }

  try {
    let query = supabase
      .from('exams')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true });

    if (options?.status) {
      query = query.eq('status', options.status);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'exam') };
    }

    return {
      data: (data ?? []).map(mapExamRowToDomain),
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

/**
 * Retrieves a single exam by ID.
 */
export async function getExam(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<Exam>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database is not configured.' };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: null, error: 'Authentication required.' };
  }

  try {
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'exam') };
    }

    return { data: mapExamRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

/**
 * Creates a new exam for the authenticated user.
 * Note: Exams are optional in QTracker; only created when user chooses.
 */
export async function createExam(
  input: CreateExamInput,
  explicitUserId?: string
): Promise<ServiceResult<Exam>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { data: null, error: 'Exam name cannot be empty.' };
  }

  try {
    const { data, error } = await supabase
      .from('exams')
      .insert({
        user_id: userId,
        name: trimmedName,
        status: input.status ?? 'active',
        target_date: input.targetDate ?? null,
      })
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'exam') };
    }

    return { data: mapExamRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

/**
 * Updates an existing exam.
 */
export async function updateExam(
  id: string,
  input: UpdateExamInput,
  explicitUserId?: string
): Promise<ServiceResult<Exam>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const updates: Partial<Database['public']['Tables']['exams']['Update']> = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      return { data: null, error: 'Exam name cannot be empty.' };
    }
    updates.name = trimmed;
  }
  if (input.status !== undefined) {
    updates.status = input.status;
  }
  if (input.targetDate !== undefined) {
    updates.target_date = input.targetDate;
  }

  try {
    const { data, error } = await supabase
      .from('exams')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'exam') };
    }

    return { data: mapExamRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'exam') };
  }
}

/**
 * Archives an exam without destroying historical study sessions.
 */
export async function archiveExam(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<Exam>> {
  return updateExam(id, { status: 'archived' }, explicitUserId);
}
