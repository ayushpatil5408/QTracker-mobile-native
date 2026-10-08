import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type { User, ServiceResult } from '@/types';
import { formatErrorMessage } from './errors';
import { requireAuthenticatedUserId, getAuthenticatedUserId } from './authContext';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];

export function mapProfileRowToDomain(
  row: ProfileRow,
  email: string | null = null
): User {
  return {
    id: row.id,
    displayName: row.display_name || 'Aspirant',
    email,
    timezone: row.timezone || 'UTC',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Retrieves the user profile for the authenticated user.
 */
export async function getProfile(
  explicitUserId?: string
): Promise<ServiceResult<User>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database is not configured.' };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: null, error: 'Authentication required.' };
  }

  try {
    let email: string | null = null;
    try {
      const { data: authData } = await supabase.auth.getUser();
      email = authData.user?.email ?? null;
    } catch {
      // Ignored if auth call fails
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'profile') };
    }

    return { data: mapProfileRowToDomain(data, email), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'profile') };
  }
}

/**
 * Updates profile display name or timezone.
 */
export async function updateProfile(
  input: { displayName?: string; timezone?: string },
  explicitUserId?: string
): Promise<ServiceResult<User>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const updates: Partial<Database['public']['Tables']['profiles']['Update']> = {};
  if (input.displayName !== undefined) {
    updates.display_name = input.displayName.trim() || null;
  }
  if (input.timezone !== undefined) {
    updates.timezone = input.timezone.trim();
  }

  try {
    let email: string | null = null;
    try {
      const { data: authData } = await supabase.auth.getUser();
      email = authData.user?.email ?? null;
    } catch {
      // Ignored
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'profile') };
    }

    return { data: mapProfileRowToDomain(data, email), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'profile') };
  }
}
