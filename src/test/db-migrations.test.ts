import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { DatabaseAdapter } from '@/db/adapter';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import {
  MIGRATIONS,
  runMigrations,
  getCurrentSchemaVersion,
  type Migration,
} from '@/db/migrations';
import { createSqliteRepositories } from '@/data/repositories/sqlite';

describe('SQLite Migrations & Repositories (Phase 2)', () => {
  let db: SqlJsMemoryAdapter;

  beforeEach(async () => {
    db = await SqlJsMemoryAdapter.create();
  });

  afterEach(async () => {
    await db.close();
  });

  it('runs initial migration on fresh database and records schema_version', async () => {
    const version = await runMigrations(db);
    expect(version).toBe(1);
    expect(await getCurrentSchemaVersion(db)).toBe(1);

    const tables = await db.query<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    );
    const tableNames = tables.map((t) => t.name);
    expect(tableNames).toContain('schema_version');
    expect(tableNames).toContain('profile');
    expect(tableNames).toContain('subjects');
    expect(tableNames).toContain('exams');
    expect(tableNames).toContain('study_sessions');
    expect(tableNames).toContain('notifications');
    expect(tableNames).toContain('notification_preferences');
    expect(tableNames).toContain('session_drafts');
  });

  it('is idempotent when runMigrations is called repeatedly', async () => {
    await runMigrations(db);
    const second = await runMigrations(db);
    expect(second).toBe(1);

    const rows = await db.query<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM schema_version'
    );
    expect(rows[0]?.cnt).toBe(1);
  });

  it('upgrades from v1 to v2 without losing existing user data', async () => {
    await runMigrations(db);
    const repos = createSqliteRepositories(db);
    await repos.profile.upsert({ displayName: 'Ayush', timezone: 'Asia/Kolkata' });
    const subject = await repos.subjects.create({ name: 'Physics' });

    const v2Migration: Migration = {
      version: 2,
      name: '002_add_subject_notes',
      async up(adapter: DatabaseAdapter) {
        await adapter.execute('ALTER TABLE subjects ADD COLUMN notes TEXT');
      },
    };

    const version = await runMigrations(db, [...MIGRATIONS, v2Migration]);
    expect(version).toBe(2);

    const profile = await repos.profile.get();
    expect(profile?.displayName).toBe('Ayush');
    const fetchedSubject = await repos.subjects.getById(subject.id);
    expect(fetchedSubject?.name).toBe('Physics');
  });

  it('enforces CHECK constraints and foreign keys on study_sessions', async () => {
    await runMigrations(db);
    const repos = createSqliteRepositories(db);
    const subject = await repos.subjects.create({ name: 'Chemistry' });

    await expect(
      repos.studySessions.create({
        subjectId: subject.id,
        studyDate: '2026-12-05',
        durationMinutes: 0,
      })
    ).rejects.toThrow();

    await expect(
      repos.studySessions.create({
        subjectId: subject.id,
        studyDate: '2026-12-05',
        durationMinutes: 30,
        targetQuestions: 10,
        correctQuestions: 6,
        wrongQuestions: 4,
        skippedQuestions: 1,
      })
    ).rejects.toThrow();

    await expect(
      repos.studySessions.create({
        subjectId: 'non-existent-subject',
        studyDate: '2026-12-05',
        durationMinutes: 30,
      })
    ).rejects.toThrow();
  });

  it('enforces ON DELETE RESTRICT for subjects and ON DELETE SET NULL for exams', async () => {
    await runMigrations(db);
    const repos = createSqliteRepositories(db);
    const subject = await repos.subjects.create({ name: 'Mathematics' });
    const exam = await repos.exams.create({ name: 'JEE Advanced' });

    const session = await repos.studySessions.create({
      subjectId: subject.id,
      examId: exam.id,
      studyDate: '2026-12-05',
      durationMinutes: 60,
      targetQuestions: 20,
      correctQuestions: 15,
      wrongQuestions: 3,
      skippedQuestions: 2,
    });

    await expect(repos.subjects.delete(subject.id)).rejects.toThrow();

    await repos.exams.delete(exam.id);
    const afterExamDelete = await repos.studySessions.getById(session.id);
    expect(afterExamDelete?.examId).toBeNull();
  });

  it('deduplicates notifications by alert_fingerprint', async () => {
    await runMigrations(db);
    const repos = createSqliteRepositories(db);

    const first = await repos.notifications.create({
      type: 'accuracy_decline',
      severity: 'warning',
      title: 'Accuracy Drop',
      body: 'Accuracy dropped 12%',
      alertFingerprint: 'accuracy_decline:2026-12-05',
    });
    const duplicate = await repos.notifications.create({
      type: 'accuracy_decline',
      severity: 'warning',
      title: 'Accuracy Drop',
      body: 'Accuracy dropped 12%',
      alertFingerprint: 'accuracy_decline:2026-12-05',
    });

    expect(first).not.toBeNull();
    expect(duplicate).toBeNull();
    expect(await repos.notifications.unreadCount()).toBe(1);
  });
});
