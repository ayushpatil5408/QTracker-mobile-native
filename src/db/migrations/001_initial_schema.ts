import type { Migration } from './types';

export const migration001InitialSchema: Migration = {
  version: 1,
  name: '001_initial_schema',
  async up(db) {
    await db.executeScript(`
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        display_name TEXT NOT NULL,
        timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
        color TEXT,
        icon TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS exams (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
        target_date TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS study_sessions (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
        exam_id TEXT REFERENCES exams(id) ON DELETE SET NULL,
        study_date TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
        target_questions INTEGER CHECK (target_questions IS NULL OR target_questions >= 0),
        correct_questions INTEGER CHECK (correct_questions IS NULL OR correct_questions >= 0),
        wrong_questions INTEGER CHECK (wrong_questions IS NULL OR wrong_questions >= 0),
        skipped_questions INTEGER CHECK (skipped_questions IS NULL OR skipped_questions >= 0),
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (
          target_questions IS NULL
          OR (COALESCE(correct_questions, 0) + COALESCE(wrong_questions, 0) + COALESCE(skipped_questions, 0) <= target_questions)
        )
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (
          type IN (
            'accuracy_decline',
            'study_time_decline',
            'volume_decline',
            'consistency_decline',
            'system'
          )
        ),
        severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'alert')),
        alert_fingerprint TEXT UNIQUE,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        related_date TEXT,
        read_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notification_preferences (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        accuracy_alerts INTEGER NOT NULL DEFAULT 1,
        time_alerts INTEGER NOT NULL DEFAULT 1,
        volume_alerts INTEGER NOT NULL DEFAULT 1,
        consistency_alerts INTEGER NOT NULL DEFAULT 1,
        notifications_enabled INTEGER NOT NULL DEFAULT 1,
        daily_target_questions INTEGER,
        daily_target_minutes INTEGER,
        daily_reminder_enabled INTEGER NOT NULL DEFAULT 0,
        daily_reminder_time TEXT NOT NULL DEFAULT '20:00',
        weekly_backup_reminder_enabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS session_drafts (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL DEFAULT '',
        exam_id TEXT,
        study_date TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 0,
        target_questions INTEGER,
        correct_questions INTEGER,
        wrong_questions INTEGER,
        skipped_questions INTEGER,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_study_sessions_study_date ON study_sessions(study_date);
      CREATE INDEX IF NOT EXISTS idx_study_sessions_subject_id ON study_sessions(subject_id);
      CREATE INDEX IF NOT EXISTS idx_study_sessions_exam_id ON study_sessions(exam_id);
      CREATE INDEX IF NOT EXISTS idx_notifications_read_at ON notifications(read_at);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_name_lower ON subjects(LOWER(name));
      CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_name_lower ON exams(LOWER(name));
    `);
  },
};
