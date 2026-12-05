import type { DatabaseAdapter, SqlParam } from '@/db/adapter';
import {
  LOCAL_USER_ID,
  type LocalNotificationPreferences,
  type PreferencesRepository,
} from '../types';

interface PreferencesRow {
  id: number;
  accuracy_alerts: number;
  time_alerts: number;
  volume_alerts: number;
  consistency_alerts: number;
  notifications_enabled: number;
  daily_target_questions: number | null;
  daily_target_minutes: number | null;
  daily_reminder_enabled: number;
  daily_reminder_time: string;
  weekly_backup_reminder_enabled: number;
  created_at: string;
  updated_at: string;
}

function mapPreferences(row: PreferencesRow): LocalNotificationPreferences {
  const notificationsEnabled = row.notifications_enabled === 1;
  return {
    userId: LOCAL_USER_ID,
    accuracyAlerts: row.accuracy_alerts === 1,
    timeAlerts: row.time_alerts === 1,
    volumeAlerts: row.volume_alerts === 1,
    consistencyAlerts: row.consistency_alerts === 1,
    pushEnabled: notificationsEnabled,
    notificationsEnabled,
    emailEnabled: false,
    dailyTargetQuestions: row.daily_target_questions,
    dailyTargetMinutes: row.daily_target_minutes,
    dailyReminderEnabled: row.daily_reminder_enabled === 1,
    dailyReminderTime: row.daily_reminder_time,
    weeklyBackupReminderEnabled: row.weekly_backup_reminder_enabled === 1,
    updatedAt: row.updated_at,
  };
}

export class SqlitePreferencesRepository implements PreferencesRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  private async ensureRow(): Promise<PreferencesRow> {
    const rows = await this.db.query<PreferencesRow>(
      'SELECT * FROM notification_preferences WHERE id = 1'
    );
    if (rows[0]) return rows[0];

    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT OR IGNORE INTO notification_preferences (
        id, accuracy_alerts, time_alerts, volume_alerts, consistency_alerts,
        notifications_enabled, daily_target_questions, daily_target_minutes,
        daily_reminder_enabled, daily_reminder_time, weekly_backup_reminder_enabled,
        created_at, updated_at
      ) VALUES (1, 1, 1, 1, 1, 1, NULL, NULL, 0, '20:00', 0, ?, ?)`,
      [now, now]
    );
    const created = await this.db.query<PreferencesRow>(
      'SELECT * FROM notification_preferences WHERE id = 1'
    );
    if (!created[0]) throw new Error('Failed to initialize preferences.');
    return created[0];
  }

  async get(): Promise<LocalNotificationPreferences> {
    const row = await this.ensureRow();
    return mapPreferences(row);
  }

  async update(
    patch: Partial<
      Omit<LocalNotificationPreferences, 'userId' | 'emailEnabled' | 'updatedAt'>
    >
  ): Promise<LocalNotificationPreferences> {
    await this.ensureRow();

    const sets: string[] = [];
    const params: SqlParam[] = [];

    if (patch.accuracyAlerts !== undefined) {
      sets.push('accuracy_alerts = ?');
      params.push(patch.accuracyAlerts ? 1 : 0);
    }
    if (patch.timeAlerts !== undefined) {
      sets.push('time_alerts = ?');
      params.push(patch.timeAlerts ? 1 : 0);
    }
    if (patch.volumeAlerts !== undefined) {
      sets.push('volume_alerts = ?');
      params.push(patch.volumeAlerts ? 1 : 0);
    }
    if (patch.consistencyAlerts !== undefined) {
      sets.push('consistency_alerts = ?');
      params.push(patch.consistencyAlerts ? 1 : 0);
    }
    const notifEnabled = patch.notificationsEnabled ?? patch.pushEnabled;
    if (notifEnabled !== undefined) {
      sets.push('notifications_enabled = ?');
      params.push(notifEnabled ? 1 : 0);
    }
    if (patch.dailyTargetQuestions !== undefined) {
      sets.push('daily_target_questions = ?');
      params.push(patch.dailyTargetQuestions);
    }
    if (patch.dailyTargetMinutes !== undefined) {
      sets.push('daily_target_minutes = ?');
      params.push(patch.dailyTargetMinutes);
    }
    if (patch.dailyReminderEnabled !== undefined) {
      sets.push('daily_reminder_enabled = ?');
      params.push(patch.dailyReminderEnabled ? 1 : 0);
    }
    if (patch.dailyReminderTime !== undefined) {
      sets.push('daily_reminder_time = ?');
      params.push(patch.dailyReminderTime);
    }
    if (patch.weeklyBackupReminderEnabled !== undefined) {
      sets.push('weekly_backup_reminder_enabled = ?');
      params.push(patch.weeklyBackupReminderEnabled ? 1 : 0);
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      params.push(new Date().toISOString());
      await this.db.execute(
        `UPDATE notification_preferences SET ${sets.join(', ')} WHERE id = 1`,
        params
      );
    }

    return this.get();
  }
}
