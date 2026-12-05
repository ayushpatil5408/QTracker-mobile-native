import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { listStudySessions } from './studySessions';
import { processAndPersistAlerts } from './alerts';
import { getNotificationPreferences } from './notifications';
import type { AlertCandidate } from '@/types';

const DAILY_REMINDER_ID = 1001;
const WEEKLY_BACKUP_REMINDER_ID = 1002;
let alertNotificationCounter = 2000;

export async function requestLocalNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') {
      return true;
    }
    if (status.display === 'denied') {
      return false;
    }
    const requested = await LocalNotifications.requestPermissions();
    return requested.display === 'granted';
  } catch {
    return false;
  }
}

export async function sendLocalAlertNotification(
  alert: AlertCandidate
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const prefsRes = await getNotificationPreferences();
    if (!prefsRes.data?.notificationsEnabled) {
      return;
    }

    const granted = await requestLocalNotificationPermission();
    if (!granted) return;

    alertNotificationCounter += 1;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: alertNotificationCounter,
          title: alert.title,
          body: alert.body,
          schedule: { at: new Date(Date.now() + 500) },
          extra: { type: alert.type, relatedDate: alert.relatedDate },
        },
      ],
    });
  } catch (err) {
    console.warn('[QTracker Notifications] Failed to dispatch local alert:', err);
  }
}

export async function scheduleDailyReminder(
  enabled: boolean,
  timeHHMM = '20:00'
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });

    if (!enabled) {
      return true;
    }

    const granted = await requestLocalNotificationPermission();
    if (!granted) {
      return false;
    }

    const [hourStr, minuteStr] = timeHHMM.split(':');
    const hour = Math.min(23, Math.max(0, Number.parseInt(hourStr ?? '20', 10) || 20));
    const minute = Math.min(59, Math.max(0, Number.parseInt(minuteStr ?? '0', 10) || 0));

    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_REMINDER_ID,
          title: 'QTracker Daily Study Reminder',
          body: 'Log today’s study session to keep your performance baseline up to date.',
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: false,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[QTracker Notifications] Failed to schedule daily reminder:', err);
    return false;
  }
}

export async function scheduleWeeklyBackupReminder(
  enabled: boolean
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: WEEKLY_BACKUP_REMINDER_ID }],
    });

    if (!enabled) {
      return true;
    }

    const granted = await requestLocalNotificationPermission();
    if (!granted) {
      return false;
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: WEEKLY_BACKUP_REMINDER_ID,
          title: 'QTracker Weekly Backup Reminder',
          body: 'Export a local JSON backup in Settings → Data to keep your study history safe.',
          schedule: {
            on: { weekday: 1, hour: 19, minute: 0 },
            repeats: true,
            allowWhileIdle: false,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('[QTracker Notifications] Failed to schedule weekly backup reminder:', err);
    return false;
  }
}

/**
 * Evaluates baseline-deviation alerts locally against SQLite study sessions,
 * persists deduplicated notifications, and dispatches OS notifications for new alerts.
 * Non-blocking: never throws.
 */
export async function evaluateAndNotifyLocalAlerts(): Promise<void> {
  try {
    const sessionsRes = await listStudySessions({});
    if (!sessionsRes.data) return;

    const alertsRes = await processAndPersistAlerts(sessionsRes.data);
    if (!alertsRes.data || alertsRes.data.length === 0) return;

    for (const alert of alertsRes.data) {
      await sendLocalAlertNotification(alert);
    }
  } catch (err) {
    console.warn('[QTracker Alerts] Non-blocking evaluation error:', err);
  }
}
