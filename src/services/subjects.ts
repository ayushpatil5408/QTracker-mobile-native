import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type {
  Subject,
  EntityStatus,
  ServiceResult,
  CreateSubjectInput,
  UpdateSubjectInput,
} from '@/types';
import { formatErrorMessage } from './errors';
import { requireAuthenticatedUserId, getAuthenticatedUserId } from './authContext';

type SubjectRow = Database['public']['Tables']['subjects']['Row'];

export function mapSubjectRowToDomain(row: SubjectRow): Subject {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    status: row.status,
    createdAt: row.created_at,
  };
}

/**
 * Lists subjects for the authenticated user.
 * By default returns active subjects unless status is specified or 'all' is desired.
 */
export async function listSubjects(options?: {
  status?: EntityStatus;
  userId?: string;
}): Promise<ServiceResult<Subject[]>> {
  if (!isSupabaseConfigured()) {
    return { data: [], error: null };
  }

  const userId = await getAuthenticatedUserId(options?.userId);
  if (!userId) {
    return { data: [], error: null };
  }

  try {
    let query = supabase
      .from('subjects')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true });

    if (options?.status) {
      query = query.eq('status', options.status);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'subject') };
    }

    return {
      data: (data ?? []).map(mapSubjectRowToDomain),
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

/**
 * Retrieves a single subject by ID.
 */
export async function getSubject(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<Subject>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database is not configured.' };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: null, error: 'Authentication required.' };
  }

  try {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'subject') };
    }

    return { data: mapSubjectRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

/**
 * Creates a new subject for the authenticated user.
 */
export async function createSubject(
  input: CreateSubjectInput,
  explicitUserId?: string
): Promise<ServiceResult<Subject>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    return { data: null, error: 'Subject name cannot be empty.' };
  }

  try {
    const { data, error } = await supabase
      .from('subjects')
      .insert({
        user_id: userId,
        name: trimmedName,
        status: input.status ?? 'active',
      })
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'subject') };
    }

    return { data: mapSubjectRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

/**
 * Updates an existing subject.
 */
export async function updateSubject(
  id: string,
  input: UpdateSubjectInput,
  explicitUserId?: string
): Promise<ServiceResult<Subject>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const updates: Partial<Database['public']['Tables']['subjects']['Update']> = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      return { data: null, error: 'Subject name cannot be empty.' };
    }
    updates.name = trimmed;
  }
  if (input.status !== undefined) {
    updates.status = input.status;
  }

  try {
    const { data, error } = await supabase
      .from('subjects')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'subject') };
    }

    return { data: mapSubjectRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'subject') };
  }
}

/**
 * Archives a subject without deleting historical study sessions.
 */
export async function archiveSubject(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<Subject>> {
  return updateSubject(id, { status: 'archived' }, explicitUserId);
}
