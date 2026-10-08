import { supabase, isSupabaseConfigured } from '@/lib/supabase';

/**
 * Resolves the authenticated user context for database operations.
 *
 * Security Principle:
 * Never allow unauthenticated / anonymous clients to execute persistent academic writes.
 * Database RLS enforces auth.uid() = user_id.
 */
export async function getAuthenticatedUserId(explicitUserId?: string): Promise<string | null> {
  if (explicitUserId) {
    return explicitUserId;
  }

  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return null;
    }
    return user.id;
  } catch {
    return null;
  }
}

/**
 * Helper to guard write operations against unauthenticated executions.
 */
export async function requireAuthenticatedUserId(
  explicitUserId?: string
): Promise<{ userId: string | null; error: string | null }> {
  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return {
      userId: null,
      error: 'Authentication required. Please sign in to perform this academic operation.',
    };
  }
  return { userId, error: null };
}
