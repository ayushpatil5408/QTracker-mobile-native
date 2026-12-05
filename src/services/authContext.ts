import { LOCAL_USER_ID } from '@/data/repositories';

/**
 * Local-first single-user device identity.
 * Always resolves to LOCAL_USER_ID without any network or auth server dependency.
 */
export async function getAuthenticatedUserId(
  explicitUserId?: string
): Promise<string | null> {
  return explicitUserId ?? LOCAL_USER_ID;
}

export async function requireAuthenticatedUserId(
  explicitUserId?: string
): Promise<{ userId: string | null; error: string | null }> {
  return {
    userId: explicitUserId ?? LOCAL_USER_ID,
    error: null,
  };
}
