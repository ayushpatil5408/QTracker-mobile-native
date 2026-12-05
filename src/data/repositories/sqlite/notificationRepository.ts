import type { DatabaseAdapter } from '@/db/adapter';
import type {
  Notification,
  NotificationType,
  NotificationSeverity,
} from '@/types';
import { generateUuid } from '@/lib/uuid';
import {
  LOCAL_USER_ID,
  type CreateNotificationInput,
  type NotificationRepository,
} from '../types';

interface NotificationRow {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  alert_fingerprint: string | null;
  title: string;
  body: string;
  related_date: string | null;
  read_at: string | null;
  created_at: string;
}

function mapNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    userId: LOCAL_USER_ID,
    type: row.type,
    title: row.title,
    body: row.body,
    severity: row.severity,
    relatedDate: row.related_date,
    alertFingerprint: row.alert_fingerprint,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export class SqliteNotificationRepository implements NotificationRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async list(unreadOnly = false): Promise<Notification[]> {
    const sql = unreadOnly
      ? 'SELECT * FROM notifications WHERE read_at IS NULL ORDER BY created_at DESC'
      : 'SELECT * FROM notifications ORDER BY created_at DESC';
    const rows = await this.db.query<NotificationRow>(sql);
    return rows.map(mapNotification);
  }

  async unreadCount(): Promise<number> {
    const rows = await this.db.query<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE read_at IS NULL'
    );
    return rows[0]?.cnt ?? 0;
  }

  async create(input: CreateNotificationInput): Promise<Notification | null> {
    if (input.alertFingerprint) {
      const existing = await this.db.query<NotificationRow>(
        'SELECT * FROM notifications WHERE alert_fingerprint = ?',
        [input.alertFingerprint]
      );
      if (existing[0]) {
        return null; // Deduplicated
      }
    }

    const id = generateUuid();
    const now = new Date().toISOString();

    await this.db.execute(
      `INSERT OR IGNORE INTO notifications (
        id, type, severity, alert_fingerprint, title, body, related_date, read_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        id,
        input.type,
        input.severity,
        input.alertFingerprint ?? null,
        input.title,
        input.body,
        input.relatedDate ?? null,
        now,
      ]
    );

    const rows = await this.db.query<NotificationRow>(
      'SELECT * FROM notifications WHERE id = ?',
      [id]
    );
    return rows[0] ? mapNotification(rows[0]) : null;
  }

  async markAsRead(id: string): Promise<Notification> {
    const now = new Date().toISOString();
    await this.db.execute(
      'UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?',
      [now, id]
    );
    const rows = await this.db.query<NotificationRow>(
      'SELECT * FROM notifications WHERE id = ?',
      [id]
    );
    if (!rows[0]) throw new Error('Notification not found.');
    return mapNotification(rows[0]);
  }

  async markAllAsRead(): Promise<void> {
    const now = new Date().toISOString();
    await this.db.execute(
      'UPDATE notifications SET read_at = ? WHERE read_at IS NULL',
      [now]
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.execute('DELETE FROM notifications WHERE id = ?', [id]);
  }
}
