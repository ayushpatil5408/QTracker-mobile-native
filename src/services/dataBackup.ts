import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getDatabase, getCurrentSchemaVersion } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import {
  hasAnyQuestionCounts,
  legacyToBlocks,
  normalizeActivityBlocks,
  parseActivityBlocksJson,
  resolveSessionBlocks,
  sumBlockMinutes,
  syncLegacyActivityFromBlocks,
  validateActivityBlocks,
} from '@/lib/activityBlocks';
import type { ActivityBlock } from '@/types';
import { clearPin } from './appLock';

export interface QTrackerBackupData {
  profile: Record<string, unknown>[];
  subjects: Record<string, unknown>[];
  exams: Record<string, unknown>[];
  study_sessions: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  notification_preferences: Record<string, unknown>[];
  session_drafts: Record<string, unknown>[];
}

export interface QTrackerBackup {
  app: 'QTracker';
  formatVersion: 1 | 2;
  schemaVersion: number;
  exportedAt: string;
  data: QTrackerBackupData;
}

export interface BackupPreview {
  exportedAt: string;
  schemaVersion: number;
  counts: {
    profile: number;
    subjects: number;
    exams: number;
    studySessions: number;
    notifications: number;
    drafts: number;
  };
}

export async function exportBackupObject(): Promise<QTrackerBackup> {
  const db = await getDatabase();
  const schemaVersion = await getCurrentSchemaVersion(db);

  const [
    profile,
    subjects,
    exams,
    study_sessions,
    notifications,
    notification_preferences,
    session_drafts,
  ] = await Promise.all([
    db.query('SELECT * FROM profile'),
    db.query('SELECT * FROM subjects ORDER BY created_at ASC'),
    db.query('SELECT * FROM exams ORDER BY created_at ASC'),
    db.query('SELECT * FROM study_sessions ORDER BY study_date ASC, created_at ASC'),
    db.query('SELECT * FROM notifications ORDER BY created_at ASC'),
    db.query('SELECT * FROM notification_preferences'),
    db.query('SELECT * FROM session_drafts ORDER BY updated_at ASC'),
  ]);

  return {
    app: 'QTracker',
    formatVersion: 2,
    schemaVersion,
    exportedAt: new Date().toISOString(),
    data: {
      profile,
      subjects,
      exams,
      study_sessions,
      notifications,
      notification_preferences,
      session_drafts,
    },
  };
}

export async function exportBackupJson(): Promise<string> {
  const obj = await exportBackupObject();
  return JSON.stringify(obj, null, 2);
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralise spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatActivityBlocksForCsv(blocks: readonly ActivityBlock[]): string {
  return blocks
    .map((b) =>
      b.purpose === 'custom' && b.customLabel?.trim()
        ? `custom(${b.customLabel.trim()}):${b.minutes}`
        : `${b.purpose}:${b.minutes}`
    )
    .join('|');
}

export async function exportStudySessionsCsv(): Promise<string> {
  const db = await getDatabase();
  const rows = await db.query<{
    id: string;
    study_date: string;
    subject_name: string | null;
    exam_name: string | null;
    activity_type: string | null;
    activity_label: string | null;
    activity_blocks: string | null;
    duration_minutes: number;
    target_questions: number | null;
    correct_questions: number | null;
    wrong_questions: number | null;
    skipped_questions: number | null;
    notes: string | null;
    created_at: string;
  }>(`
    SELECT
      ss.id,
      ss.study_date,
      s.name AS subject_name,
      e.name AS exam_name,
      ss.activity_type,
      ss.activity_label,
      ss.activity_blocks,
      ss.duration_minutes,
      ss.target_questions,
      ss.correct_questions,
      ss.wrong_questions,
      ss.skipped_questions,
      ss.notes,
      ss.created_at
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    LEFT JOIN exams e ON e.id = ss.exam_id
    ORDER BY ss.study_date DESC, ss.created_at DESC
  `);

  const headers = [
    'id',
    'study_date',
    'subject',
    'exam',
    'activity_type',
    'activity_label',
    'duration_minutes',
    'target_questions',
    'correct_questions',
    'wrong_questions',
    'skipped_questions',
    'notes',
    'created_at',
    'activity_blocks',
    'total_minutes',
  ];

  const lines = [
    headers.join(','),
    ...rows.map((r) => {
      const parsedBlocks = parseActivityBlocksJson(r.activity_blocks);
      const resolvedBlocks = resolveSessionBlocks({
        id: r.id,
        activityBlocks: parsedBlocks,
        durationMinutes: r.duration_minutes,
        activityType: r.activity_type,
        activityLabel: r.activity_label,
        targetQuestions: r.target_questions,
        correctQuestions: r.correct_questions,
        wrongQuestions: r.wrong_questions,
        skippedQuestions: r.skipped_questions,
      });
      const totalMinutes = sumBlockMinutes(resolvedBlocks);

      return [
        r.id,
        r.study_date,
        r.subject_name ?? '',
        r.exam_name ?? '',
        r.activity_type ?? 'question_solving',
        r.activity_label ?? '',
        r.duration_minutes,
        r.target_questions ?? '',
        r.correct_questions ?? '',
        r.wrong_questions ?? '',
        r.skipped_questions ?? '',
        r.notes ?? '',
        r.created_at,
        formatActivityBlocksForCsv(resolvedBlocks),
        totalMinutes,
      ]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];

  return lines.join('\n');
}

export async function shareOrDownloadFile(
  filename: string,
  content: string,
  mimeType: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: filename,
      url: written.uri,
      dialogTitle: `Share ${filename}`,
    });
    return;
  }

  // Web browser fallback download
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackup(rawJson: string): {
  backup: QTrackerBackup | null;
  preview: BackupPreview | null;
  error: string | null;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<QTrackerBackup>;
    if (!parsed || typeof parsed !== 'object') {
      return { backup: null, preview: null, error: 'Invalid JSON backup object.' };
    }
    if (
      parsed.app !== 'QTracker' ||
      (parsed.formatVersion !== 1 && parsed.formatVersion !== 2)
    ) {
      return {
        backup: null,
        preview: null,
        error: 'Unrecognized backup file format. Expected QTracker v1 or v2 backup.',
      };
    }
    if (!parsed.data || typeof parsed.data !== 'object') {
      return { backup: null, preview: null, error: 'Backup is missing data payload.' };
    }

    const d = parsed.data;
    if (
      !Array.isArray(d.profile) ||
      !Array.isArray(d.subjects) ||
      !Array.isArray(d.exams) ||
      !Array.isArray(d.study_sessions) ||
      !Array.isArray(d.notifications) ||
      !Array.isArray(d.notification_preferences)
    ) {
      return {
        backup: null,
        preview: null,
        error: 'Backup tables are malformed or incomplete.',
      };
    }

    const normalized: QTrackerBackup = {
      app: 'QTracker',
      formatVersion: parsed.formatVersion,
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      data: {
        profile: d.profile,
        subjects: d.subjects,
        exams: d.exams,
        study_sessions: d.study_sessions,
        notifications: d.notifications,
        notification_preferences: d.notification_preferences,
        session_drafts: Array.isArray(d.session_drafts) ? d.session_drafts : [],
      },
    };

    return {
      backup: normalized,
      preview: {
        exportedAt: normalized.exportedAt,
        schemaVersion: normalized.schemaVersion,
        counts: {
          profile: normalized.data.profile.length,
          subjects: normalized.data.subjects.length,
          exams: normalized.data.exams.length,
          studySessions: normalized.data.study_sessions.length,
          notifications: normalized.data.notifications.length,
          drafts: normalized.data.session_drafts.length,
        },
      },
      error: null,
    };
  } catch (err) {
    return {
      backup: null,
      preview: null,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON file.',
    };
  }
}

export async function restoreBackup(
  backup: QTrackerBackup,
  mode: 'merge' | 'replace'
): Promise<void> {
  const db = await getDatabase();
  const { data } = backup;

  // Pre-validate all study_sessions and session_drafts before writing anything.
  const preparedSessions = data.study_sessions.map((row, index) => {
    const id = String(row.id ?? '');
    const label = `study_sessions[${index}] (id: "${id || 'missing'}")`;
    const duration = Number(row.duration_minutes);
    if (!Number.isFinite(duration) || Math.round(duration) <= 0) {
      throw new Error(`${label}: duration_minutes must be greater than zero.`);
    }
    const roundedDuration = Math.round(duration);
    const targetQ = row.target_questions != null ? Number(row.target_questions) : null;
    const correctQ = row.correct_questions != null ? Number(row.correct_questions) : null;
    const wrongQ = row.wrong_questions != null ? Number(row.wrong_questions) : null;
    const skippedQ = row.skipped_questions != null ? Number(row.skipped_questions) : null;

    let blocks: ActivityBlock[];
    let activityType = String(row.activity_type ?? 'question_solving');
    let activityLabel = row.activity_label != null ? String(row.activity_label) : null;

    if (row.activity_blocks != null) {
      let rawBlocks: unknown;
      if (typeof row.activity_blocks === 'string') {
        try {
          rawBlocks = JSON.parse(row.activity_blocks);
        } catch {
          throw new Error(`${label}: invalid activity_blocks JSON.`);
        }
      } else {
        rawBlocks = row.activity_blocks;
      }

      const blockErr = validateActivityBlocks(rawBlocks as ActivityBlock[], {
        targetQuestions: targetQ,
        correctQuestions: correctQ,
        wrongQuestions: wrongQ,
        skippedQuestions: skippedQ,
      });
      if (blockErr) {
        throw new Error(`${label}: ${blockErr}`);
      }

      blocks = normalizeActivityBlocks(rawBlocks as ActivityBlock[]);
      const sum = sumBlockMinutes(blocks);
      if (sum !== roundedDuration) {
        throw new Error(
          `${label}: duration_minutes (${roundedDuration}m) does not match sum of activity_blocks (${sum}m).`
        );
      }
      const synced = syncLegacyActivityFromBlocks(blocks);
      activityType = synced.activityType;
      activityLabel = synced.activityLabel;
    } else {
      const hasCounts = hasAnyQuestionCounts({
        targetQuestions: targetQ,
        correctQuestions: correctQ,
        wrongQuestions: wrongQ,
        skippedQuestions: skippedQ,
      });
      blocks = legacyToBlocks({
        durationMinutes: roundedDuration,
        activityType,
        activityLabel,
        hasQuestionCounts: hasCounts,
        blockId: `imp-${id || index}`,
      });
    }

    return {
      row,
      id,
      duration: roundedDuration,
      targetQ,
      correctQ,
      wrongQ,
      skippedQ,
      activityType,
      activityLabel,
      blocksJson: JSON.stringify(blocks),
    };
  });

  const preparedDrafts = data.session_drafts.map((row, index) => {
    const id = String(row.id ?? '');
    const label = `session_drafts[${index}] (id: "${id || 'missing'}")`;
    const duration = Number(row.duration_minutes ?? 0);
    const roundedDuration = Number.isFinite(duration)
      ? Math.max(0, Math.round(duration))
      : 0;
    const targetQ = row.target_questions != null ? Number(row.target_questions) : null;
    const correctQ = row.correct_questions != null ? Number(row.correct_questions) : null;
    const wrongQ = row.wrong_questions != null ? Number(row.wrong_questions) : null;
    const skippedQ = row.skipped_questions != null ? Number(row.skipped_questions) : null;

    let blocksJson: string | null = null;
    if (row.activity_blocks != null) {
      const serialized =
        typeof row.activity_blocks === 'string'
          ? row.activity_blocks
          : JSON.stringify(row.activity_blocks);
      const parsed = parseActivityBlocksJson(serialized, { allowIncomplete: true });
      if (!parsed) {
        throw new Error(`${label}: invalid activity_blocks JSON.`);
      }
      blocksJson = JSON.stringify(parsed);
    } else if (roundedDuration > 0) {
      const hasCounts = hasAnyQuestionCounts({
        targetQuestions: targetQ,
        correctQuestions: correctQ,
        wrongQuestions: wrongQ,
        skippedQuestions: skippedQ,
      });
      const derived = legacyToBlocks({
        durationMinutes: roundedDuration,
        activityType: row.activity_type != null ? String(row.activity_type) : null,
        activityLabel: row.activity_label != null ? String(row.activity_label) : null,
        hasQuestionCounts: hasCounts,
        blockId: `imp-draft-${id || index}`,
      });
      blocksJson = JSON.stringify(derived);
    }

    return {
      row,
      id,
      duration: roundedDuration,
      targetQ,
      correctQ,
      wrongQ,
      skippedQ,
      activityType: String(row.activity_type ?? 'question_solving'),
      activityLabel: row.activity_label != null ? String(row.activity_label) : null,
      blocksJson,
    };
  });

  await db.runInTransaction(async () => {
    if (mode === 'replace') {
      await db.execute('DELETE FROM session_drafts');
      await db.execute('DELETE FROM notifications');
      await db.execute('DELETE FROM notification_preferences');
      await db.execute('DELETE FROM study_sessions');
      await db.execute('DELETE FROM exams');
      await db.execute('DELETE FROM subjects');
      await db.execute('DELETE FROM profile');
    }

    const verb = mode === 'replace' ? 'INSERT' : 'INSERT OR IGNORE';

    for (const row of data.profile) {
      await db.execute(
        `${verb} INTO profile (id, display_name, timezone, created_at, updated_at)
         VALUES (1, ?, ?, ?, ?)`,
        [
          String(row.display_name ?? 'Student'),
          String(row.timezone ?? 'Asia/Kolkata'),
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const row of data.subjects) {
      await db.execute(
        `${verb} INTO subjects (id, name, status, color, icon, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          String(row.id),
          String(row.name),
          String(row.status ?? 'active'),
          row.color != null ? String(row.color) : null,
          row.icon != null ? String(row.icon) : null,
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const row of data.exams) {
      await db.execute(
        `${verb} INTO exams (id, name, status, target_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          String(row.id),
          String(row.name),
          String(row.status ?? 'active'),
          row.target_date != null ? String(row.target_date) : null,
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const item of preparedSessions) {
      const { row } = item;
      await db.execute(
        `${verb} INTO study_sessions (
          id, subject_id, exam_id, activity_type, activity_label, activity_blocks, study_date, duration_minutes,
          target_questions, correct_questions, wrong_questions, skipped_questions,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          String(row.subject_id),
          row.exam_id != null ? String(row.exam_id) : null,
          item.activityType,
          item.activityLabel,
          item.blocksJson,
          String(row.study_date),
          item.duration,
          item.targetQ,
          item.correctQ,
          item.wrongQ,
          item.skippedQ,
          row.notes != null ? String(row.notes) : null,
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const row of data.notifications) {
      await db.execute(
        `${verb} INTO notifications (
          id, type, severity, alert_fingerprint, title, body, related_date, read_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          String(row.id),
          String(row.type),
          String(row.severity ?? 'info'),
          row.alert_fingerprint != null ? String(row.alert_fingerprint) : null,
          String(row.title),
          String(row.body),
          row.related_date != null ? String(row.related_date) : null,
          row.read_at != null ? String(row.read_at) : null,
          String(row.created_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const row of data.notification_preferences) {
      await db.execute(
        `${verb} INTO notification_preferences (
          id, accuracy_alerts, time_alerts, volume_alerts, consistency_alerts,
          notifications_enabled, daily_target_questions, daily_target_minutes,
          daily_reminder_enabled, daily_reminder_time, weekly_backup_reminder_enabled,
          created_at, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(row.accuracy_alerts ?? 1),
          Number(row.time_alerts ?? 1),
          Number(row.volume_alerts ?? 1),
          Number(row.consistency_alerts ?? 1),
          Number(row.notifications_enabled ?? 1),
          row.daily_target_questions != null ? Number(row.daily_target_questions) : null,
          row.daily_target_minutes != null ? Number(row.daily_target_minutes) : null,
          Number(row.daily_reminder_enabled ?? 0),
          String(row.daily_reminder_time ?? '20:00'),
          Number(row.weekly_backup_reminder_enabled ?? 0),
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? new Date().toISOString()),
        ]
      );
    }

    for (const item of preparedDrafts) {
      const { row } = item;
      await db.execute(
        `${verb} INTO session_drafts (
          id, subject_id, exam_id, activity_type, activity_label, activity_blocks, study_date, duration_minutes,
          target_questions, correct_questions, wrong_questions, skipped_questions,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          String(row.subject_id ?? ''),
          row.exam_id != null ? String(row.exam_id) : null,
          item.activityType,
          item.activityLabel,
          item.blocksJson,
          String(row.study_date),
          item.duration,
          item.targetQ,
          item.correctQ,
          item.wrongQ,
          item.skippedQ,
          String(row.notes ?? ''),
          String(row.created_at ?? new Date().toISOString()),
          String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
        ]
      );
    }
  });

  clearRepositoryCache();
}

export async function deleteAllData(): Promise<void> {
  const db = await getDatabase();
  await db.runInTransaction(async () => {
    await db.execute('DELETE FROM session_drafts');
    await db.execute('DELETE FROM notifications');
    await db.execute('DELETE FROM notification_preferences');
    await db.execute('DELETE FROM study_sessions');
    await db.execute('DELETE FROM exams');
    await db.execute('DELETE FROM subjects');
    await db.execute('DELETE FROM profile');
  });
  await clearPin();
  clearRepositoryCache();
}
