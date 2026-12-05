import {
  getRepositories,
  type LocalNotificationPreferences,
} from '@/data/repositories';
import type {
  Notification,
  NotificationPreferences,
  NotificationSeverity,
  NotificationType,
  ServiceResult,
} from '@/types';
import { formatErrorMessage } from './errors';

export interface CreateNotificationInput {
  userId?: string;
  type: NotificationType | string;
  title: string;
  body: string;
  severity?: NotificationSeverity;
  relatedDate?: string | null;
  alertFingerprint?: string | null;
}

export async function listNotifications(options?: {
  unreadOnly?: boolean;
  userId?: string;
}): Promise<ServiceResult<Notification[]>> {
  try {
    const repos = await getRepositories();
    const notifications = await repos.notifications.list(options?.unreadOnly);
    return { data: notifications, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

export async function markNotificationRead(
  id: string
): Promise<ServiceResult<Notification>> {
  try {
    const repos = await getRepositories();
    const updated = await repos.notifications.markAsRead(id);
    return { data: updated, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

export async function markAllNotificationsRead(): Promise<ServiceResult<number>> {
  try {
    const repos = await getRepositories();
    const unreadBefore = await repos.notifications.unreadCount();
    await repos.notifications.markAllAsRead();
    return { data: unreadBefore, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

export async function createNotification(
  input: CreateNotificationInput
): Promise<ServiceResult<Notification>> {
  try {
    const repos = await getRepositories();
    const created = await repos.notifications.create({
      type: input.type as NotificationType,
      title: input.title,
      body: input.body,
      severity: input.severity ?? 'info',
      relatedDate: input.relatedDate ?? null,
      alertFingerprint: input.alertFingerprint ?? null,
    });
    return { data: created, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

const EVIDENCE_MARKER = '<!-- qtracker:evidence:';

export function formatNotificationBodyWithEvidence(
  displayText: string,
  evidence: import('@/types').AlertEvidence
): string {
  return `${displayText}\n\n${EVIDENCE_MARKER}${JSON.stringify(evidence)} -->`;
}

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

export async function getNotificationPreferences(): Promise<
  ServiceResult<LocalNotificationPreferences>
> {
  try {
    const repos = await getRepositories();
    const prefs = await repos.preferences.get();
    return { data: prefs, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}

export async function updateNotificationPreferences(
  input: Partial<
    NotificationPreferences &
      Pick<
        LocalNotificationPreferences,
        | 'notificationsEnabled'
        | 'dailyTargetQuestions'
        | 'dailyTargetMinutes'
        | 'dailyReminderEnabled'
        | 'dailyReminderTime'
        | 'weeklyBackupReminderEnabled'
      >
  >
): Promise<ServiceResult<LocalNotificationPreferences>> {
  try {
    const repos = await getRepositories();
    const updated = await repos.preferences.update(input);
    return { data: updated, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'notification') };
  }
}
