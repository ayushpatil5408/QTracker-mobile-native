import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type {
  Notification,
  NotificationPreferences,
  NotificationType,
  ServiceResult,
} from '@/types';
import { formatErrorMessage } from './errors';
import { requireAuthenticatedUserId, getAuthenticatedUserId } from './authContext';

type NotificationRow = Database['public']['Tables']['notifications']['Row'];
type PreferencesRow = Database['public']['Tables']['notification_preferences']['Row'];

export function mapNotificationRowToDomain(row: NotificationRow): Notification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    severity: row.severity,
    relatedDate: row.related_date,
    alertFingerprint: row.alert_fingerprint ?? null,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export function mapPreferencesRowToDomain(row: PreferencesRow): NotificationPreferences {
  return {
    userId: row.user_id,
    accuracyAlerts: row.accuracy_alerts,
    timeAlerts: row.time_alerts,
    volumeAlerts: row.volume_alerts,
    consistencyAlerts: row.consistency_alerts,
    pushEnabled: row.push_enabled,
    emailEnabled: row.email_enabled,
  };
}

/**
 * Lists persistent notifications for the authenticated user.
 */
export async function listNotifications(options?: {
  unreadOnly?: boolean;
  userId?: string;
}): Promise<ServiceResult<Notification[]>> {
  if (!isSupabaseConfigured()) {
    return { data: [], error: null };
  }

  const userId = await getAuthenticatedUserId(options?.userId);
  if (!userId) {
    return { data: [], error: null };
  }

  try {
    let query = supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (options?.unreadOnly) {
      query = query.is('read_at', null);
    }

    const { data, error } = await query;

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    return {
      data: (data ?? []).map(mapNotificationRowToDomain),
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

/**
 * Marks a single notification as read by setting read_at = now().
 */
export async function markNotificationRead(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<Notification>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    return { data: mapNotificationRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

/**
 * Marks all unread notifications for the user as read.
 */
export async function markAllNotificationsRead(
  explicitUserId?: string
): Promise<ServiceResult<number>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null)
      .select('id');

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    return { data: data?.length ?? 0, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

export interface CreateNotificationInput {
  userId?: string;
  type: string;
  title: string;
  body: string;
  severity?: 'info' | 'warning' | 'alert';
  relatedDate?: string | null;
  alertFingerprint?: string | null;
}

/**
 * In-memory mock store for test environments without Supabase.
 */
const mockNotificationsStore: Notification[] = [];

export const ALERT_FINGERPRINT_UNIQUE_INDEX = 'idx_notifications_user_fingerprint';

/**
 * Checks whether an error specifically represents an alert fingerprint uniqueness conflict.
 * PostgreSQL 23505 (unique_violation) is only treated as an idempotent duplicate if it
 * is associated with idx_notifications_user_fingerprint or the alert_fingerprint column.
 * All other unique constraint violations (e.g. primary key, unrelated columns) are propagated.
 */
export function isAlertFingerprintUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as {
    code?: string;
    message?: string;
    details?: string;
    constraint?: string;
  };

  const code = err.code;
  const message = err.message ?? (error instanceof Error ? error.message : '');
  const details = err.details ?? '';
  const constraint = err.constraint ?? '';

  // Must be PostgreSQL 23505 unique_violation
  const is23505 = code === '23505' || message.includes('23505');
  if (!is23505) {
    return false;
  }

  // Must specifically involve the alert fingerprint uniqueness constraint or column
  return (
    constraint === ALERT_FINGERPRINT_UNIQUE_INDEX ||
    message.includes(ALERT_FINGERPRINT_UNIQUE_INDEX) ||
    details.includes(ALERT_FINGERPRINT_UNIQUE_INDEX) ||
    message.includes('alert_fingerprint') ||
    details.includes('alert_fingerprint')
  );
}

/**
 * Creates a persistent notification for the authenticated user.
 * Concurrency-safe: Duplicate alert_fingerprint errors are treated as an
 * expected idempotent outcome, returning { data: null, error: null }.
 */
export async function createNotification(
  input: CreateNotificationInput,
  explicitUserId?: string
): Promise<ServiceResult<Notification>> {
  if (!isSupabaseConfigured()) {
    const targetUserId = explicitUserId ?? input.userId ?? 'mock-user';

    // In mock mode, enforce user-scoped fingerprint uniqueness
    if (input.alertFingerprint) {
      const exists = mockNotificationsStore.some(
        (n) => n.userId === targetUserId && n.alertFingerprint === input.alertFingerprint
      );
      if (exists) {
        // Expected idempotent outcome under concurrency
        return { data: null, error: null };
      }
    }

    const mockNotification: Notification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: targetUserId,
      type: input.type as NotificationType,
      title: input.title,
      body: input.body,
      severity: input.severity ?? 'info',
      relatedDate: input.relatedDate ?? null,
      alertFingerprint: input.alertFingerprint ?? null,
      readAt: null,
      createdAt: new Date().toISOString(),
    };
    mockNotificationsStore.push(mockNotification);
    return { data: mockNotification, error: null };
  }

  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId ?? input.userId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  try {
    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        type: input.type,
        title: input.title,
        body: input.body,
        severity: input.severity ?? 'info',
        related_date: input.relatedDate ?? null,
        alert_fingerprint: input.alertFingerprint ?? null,
      })
      .select('*')
      .single();

    if (error) {
      // Only treat specific alert_fingerprint unique constraint violation as idempotent duplicate
      if (input.alertFingerprint && isAlertFingerprintUniqueViolation(error)) {
        return { data: null, error: null };
      }

      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    return { data: mapNotificationRowToDomain(data), error: null };
  } catch (err) {
    if (input.alertFingerprint && isAlertFingerprintUniqueViolation(err)) {
      return { data: null, error: null };
    }
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

const EVIDENCE_MARKER = '<!-- qtracker:evidence:';

/**
 * Serializes structured alert evidence into the notification body without schema change.
 */
export function formatNotificationBodyWithEvidence(
  displayText: string,
  evidence: import('@/types').AlertEvidence
): string {
  return `${displayText}\n\n${EVIDENCE_MARKER}${JSON.stringify(evidence)} -->`;
}

/**
 * Extracts human-readable display text and structured alert evidence from notification body.
 */
export function parseNotificationBody(rawBody: string): {
  displayText: string;
  evidence: import('@/types').AlertEvidence | null;
} {
  const idx = rawBody.indexOf(EVIDENCE_MARKER);
  if (idx === -1) {
    return { displayText: rawBody.trim(), evidence: null };
  }
  const displayText = rawBody.substring(0, idx).trim();
  const endIdx = rawBody.indexOf('-->', idx);
  if (endIdx === -1) {
    return { displayText, evidence: null };
  }
  const jsonStr = rawBody.substring(idx + EVIDENCE_MARKER.length, endIdx).trim();
  try {
    const evidence = JSON.parse(jsonStr) as import('@/types').AlertEvidence;
    return { displayText, evidence };
  } catch {
    return { displayText, evidence: null };
  }
}

/**
 * Retrieves notification preferences for the user.
 */
export async function getNotificationPreferences(
  explicitUserId?: string
): Promise<ServiceResult<NotificationPreferences>> {
  if (!isSupabaseConfigured()) {
    return {
      data: {
        userId: explicitUserId || '',
        accuracyAlerts: true,
        timeAlerts: true,
        volumeAlerts: true,
        consistencyAlerts: true,
        pushEnabled: false,
        emailEnabled: false,
      },
      error: null,
    };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: null, error: 'Authentication required.' };
  }

  try {
    const { data, error } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    if (!data) {
      // Default preferences if row does not exist yet
      return {
        data: {
          userId,
          accuracyAlerts: true,
          timeAlerts: true,
          volumeAlerts: true,
          consistencyAlerts: true,
          pushEnabled: false,
          emailEnabled: false,
        },
        error: null,
      };
    }

    return { data: mapPreferencesRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

/**
 * Updates notification preferences for the user.
 */
export async function updateNotificationPreferences(
  input: Partial<NotificationPreferences>,
  explicitUserId?: string
): Promise<ServiceResult<NotificationPreferences>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  const updates: Partial<Database['public']['Tables']['notification_preferences']['Update']> = {};
  if (input.accuracyAlerts !== undefined) updates.accuracy_alerts = input.accuracyAlerts;
  if (input.timeAlerts !== undefined) updates.time_alerts = input.timeAlerts;
  if (input.volumeAlerts !== undefined) updates.volume_alerts = input.volumeAlerts;
  if (input.consistencyAlerts !== undefined) updates.consistency_alerts = input.consistencyAlerts;
  if (input.pushEnabled !== undefined) updates.push_enabled = input.pushEnabled;
  if (input.emailEnabled !== undefined) updates.email_enabled = input.emailEnabled;

  try {
    const { data, error } = await supabase
      .from('notification_preferences')
      .upsert({
        user_id: userId,
        ...updates,
      })
      .select('*')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'notification') };
    }

    return { data: mapPreferencesRowToDomain(data), error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}
