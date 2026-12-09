import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import {
  upsertProfile,
  getProfile,
  createSubject,
  listSubjects,
  createExam,
  listExams,
  createStudySession,
  listStudySessions,
  createNotification,
  listNotifications,
  exportBackupJson,
  exportStudySessionsCsv,
  parseAndValidateBackup,
  restoreBackup,
  deleteAllData,
} from '@/services';

describe('Data Safety: Backup, Restore, CSV & Wipe (Phase 5)', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  it('round-trips export -> deleteAllData -> restoreBackup (replace) with identical data', async () => {
    await upsertProfile({ displayName: 'Ayush', timezone: 'Asia/Kolkata' });
    const sub = await createSubject({ name: 'Physics' });
    const exam = await createExam({ name: 'JEE Advanced', targetDate: '2027-05-20' });
    await createStudySession({
      subjectId: sub.data!.id,
      examId: exam.data!.id,
      studyDate: '2026-12-05',
      durationMinutes: 75,
      targetQuestions: 30,
      correctQuestions: 24,
      wrongQuestions: 4,
      skippedQuestions: 2,
      notes: 'Rotational mechanics, "hard" set',
    });
    await createNotification({
      type: 'system',
      title: 'Welcome',
      body: 'Local cockpit ready',
      alertFingerprint: 'welcome-1',
    });

    const json = await exportBackupJson();
    const parsed = parseAndValidateBackup(json);
    expect(parsed.error).toBeNull();
    expect(parsed.preview?.counts.subjects).toBe(1);
    expect(parsed.preview?.counts.exams).toBe(1);
    expect(parsed.preview?.counts.studySessions).toBe(1);
    expect(parsed.preview?.counts.notifications).toBe(1);

    await deleteAllData();
    expect((await getProfile()).data).toBeNull();
    expect((await listSubjects()).data).toHaveLength(0);
    expect((await listStudySessions()).data).toHaveLength(0);

    await restoreBackup(parsed.backup!, 'replace');

    expect((await getProfile()).data?.displayName).toBe('Ayush');
    expect((await listSubjects()).data?.[0]?.name).toBe('Physics');
    expect((await listExams()).data?.[0]?.name).toBe('JEE Advanced');
    const restoredSessions = (await listStudySessions()).data ?? [];
    expect(restoredSessions).toHaveLength(1);
    expect(restoredSessions[0]?.durationMinutes).toBe(75);
    expect(restoredSessions[0]?.notes).toBe('Rotational mechanics, "hard" set');
    expect((await listNotifications()).data).toHaveLength(1);
  });

  it('supports merge restore without overwriting existing rows', async () => {
    await upsertProfile({ displayName: 'Original', timezone: 'UTC' });
    const s1 = await createSubject({ name: 'Physics' });

    const json = await exportBackupJson();
    const parsed = parseAndValidateBackup(json);

    await createSubject({ name: 'Chemistry' });
    await restoreBackup(parsed.backup!, 'merge');

    const subjects = (await listSubjects()).data ?? [];
    expect(subjects.map((s) => s.name)).toContain('Physics');
    expect(subjects.map((s) => s.name)).toContain('Chemistry');
    expect(subjects.find((s) => s.id === s1.data!.id)).toBeDefined();
  });

  it('rolls back restore transaction on invalid constraint data', async () => {
    await upsertProfile({ displayName: 'SafeUser', timezone: 'UTC' });
    const sub = await createSubject({ name: 'Biology' });

    const json = await exportBackupJson();
    const parsed = parseAndValidateBackup(json);
    // Corrupt a session duration to violate CHECK (duration_minutes > 0)
    parsed.backup!.data.study_sessions.push({
      id: 'bad-sess',
      subject_id: sub.data!.id,
      exam_id: null,
      study_date: '2026-12-05',
      duration_minutes: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    await expect(restoreBackup(parsed.backup!, 'replace')).rejects.toThrow();

    // Original data must still be intact due to transaction rollback
    expect((await getProfile()).data?.displayName).toBe('SafeUser');
    expect((await listSubjects()).data).toHaveLength(1);
  });

  it('exports RFC-4180 CSV with subject and exam names', async () => {
    const sub = await createSubject({ name: 'Math' });
    const exam = await createExam({ name: 'GATE' });
    await createStudySession({
      subjectId: sub.data!.id,
      examId: exam.data!.id,
      studyDate: '2026-12-05',
      durationMinutes: 60,
      targetQuestions: 20,
      correctQuestions: 15,
      wrongQuestions: 3,
      skippedQuestions: 2,
      notes: 'Linear algebra, "eigenvalues"',
    });

    const csv = await exportStudySessionsCsv();
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('study_date,subject,exam,activity_type,activity_label,duration_minutes');
    expect(lines[1]).toContain('2026-12-05,Math,GATE,question_solving,,60,20,15,3,2,"Linear algebra, ""eigenvalues"""');
  });
});
