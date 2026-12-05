import { getRepositories } from '@/data/repositories';
import type { User, ServiceResult } from '@/types';
import { formatErrorMessage } from './errors';

/**
 * Retrieves the local user profile. Returns null if onboarding has not been completed yet.
 */
export async function getProfile(): Promise<ServiceResult<User>> {
  try {
    const repos = await getRepositories();
    const profile = await repos.profile.get();
    return { data: profile, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'profile') };
  }
}

/**
 * Creates or updates the local user profile (used during onboarding and profile settings).
 */
export async function upsertProfile(input: {
  displayName: string;
  timezone?: string;
}): Promise<ServiceResult<User>> {
  const displayName = input.displayName.trim();
  if (!displayName) {
    return { data: null, error: 'Display name is required.' };
  }

  try {
    const repos = await getRepositories();
    const profile = await repos.profile.upsert({
      displayName,
      timezone:
        input.timezone?.trim() ||
        Intl.DateTimeFormat().resolvedOptions().timeZone ||
        'Asia/Kolkata',
    });
    return { data: profile, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'profile') };
  }
}

/**
 * Updates profile display name or timezone.
 */
export async function updateProfile(input: {
  displayName?: string;
  timezone?: string;
}): Promise<ServiceResult<User>> {
  try {
    const repos = await getRepositories();
    const profile = await repos.profile.update({
      ...(input.displayName !== undefined
        ? { displayName: input.displayName.trim() || 'Student' }
        : {}),
      ...(input.timezone !== undefined
        ? { timezone: input.timezone.trim() || 'Asia/Kolkata' }
        : {}),
    });
    return { data: profile, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'profile') };
  }
}
