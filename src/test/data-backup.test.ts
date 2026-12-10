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

  it('imports a pre-Step-7 (v1) backup fixture without activity_blocks and derives blocks on restore', async () => {
    const v1BackupJson = JSON.stringify({
      app: 'QTracker',
      formatVersion: 1,
      schemaVersion: 2,
      exportedAt: '2026-12-09T12:00:00.000Z',
      data: {
        profile: [
          {
            id: 1,
            display_name: 'Legacy Student',
            timezone: 'Asia/Kolkata',
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
          },
        ],
        subjects: [
          {
            id: 'sub-legacy-1',
            name: 'Anatomy',
            status: 'active',
            color: null,
            icon: null,
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
          },
        ],
        exams: [],
        study_sessions: [
          {
            id: 'sess-legacy-vid',
            subject_id: 'sub-legacy-1',
            exam_id: null,
            activity_type: 'video_lecture',
            activity_label: null,
            study_date: '2026-12-08',
            duration_minutes: 50,
            target_questions: null,
            correct_questions: null,
            wrong_questions: null,
            skipped_questions: null,
            notes: 'Watched lecture',
            created_at: '2026-12-08T10:00:00.000Z',
            updated_at: '2026-12-08T10:00:00.000Z',
          },
          {
            id: 'sess-legacy-mcq',
            subject_id: 'sub-legacy-1',
            exam_id: null,
            activity_type: 'question_solving',
            activity_label: null,
            study_date: '2026-12-09',
            duration_minutes: 40,
            target_questions: 25,
            correct_questions: 20,
            wrong_questions: 5,
            skipped_questions: 0,
            notes: null,
            created_at: '2026-12-09T10:00:00.000Z',
            updated_at: '2026-12-09T10:00:00.000Z',
          },
        ],
        notifications: [],
        notification_preferences: [],
        session_drafts: [],
      },
    });

    const parsed = parseAndValidateBackup(v1BackupJson);
    expect(parsed.error).toBeNull();
    await restoreBackup(parsed.backup!, 'replace');

    const sessions = (await listStudySessions()).data ?? [];
    expect(sessions).toHaveLength(2);
    const vid = sessions.find((s) => s.id === 'sess-legacy-vid');
    const mcq = sessions.find((s) => s.id === 'sess-legacy-mcq');
    expect(vid?.activityBlocks?.[0]?.purpose).toBe('video');
    expect(vid?.activityBlocks?.[0]?.minutes).toBe(50);
    expect(mcq?.activityBlocks?.[0]?.purpose).toBe('mcq');
    expect(mcq?.activityBlocks?.[0]?.minutes).toBe(40);
  });

  it('round-trips multi-block sessions and drafts identically in formatVersion 2', async () => {
    await upsertProfile({ displayName: 'Ayush', timezone: 'Asia/Kolkata' });
    const sub = await createSubject({ name: 'Pharmacology' });
    const created = await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 135,
      activityBlocks: [
        { id: 'b1', purpose: 'video', minutes: 60 },
        { id: 'b2', purpose: 'notes', minutes: 30 },
        { id: 'b3', purpose: 'mcq', minutes: 45 },
      ],
      targetQuestions: 30,
      correctQuestions: 24,
      wrongQuestions: 6,
    });

    const json = await exportBackupJson();
    const parsed = parseAndValidateBackup(json);
    expect(parsed.error).toBeNull();
    expect(parsed.backup?.formatVersion).toBe(2);

    await deleteAllData();
    await restoreBackup(parsed.backup!, 'replace');

    const restored = (await listStudySessions()).data ?? [];
    expect(restored).toHaveLength(1);
    expect(restored[0]?.id).toBe(created.data!.id);
    expect(restored[0]?.activityBlocks).toEqual([
      { id: 'b1', purpose: 'video', minutes: 60 },
      { id: 'b2', purpose: 'notes', minutes: 30 },
      { id: 'b3', purpose: 'mcq', minutes: 45 },
    ]);
  });

  it('aborts restore atomically and names the failing record on corrupt blocks or duration/sum mismatch', async () => {
    await upsertProfile({ displayName: 'KeepMe', timezone: 'UTC' });
    const sub = await createSubject({ name: 'Physiology' });
    await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 40,
      activityBlocks: [{ id: 'b1', purpose: 'revision', minutes: 40 }],
    });

    const json = await exportBackupJson();

    // 1. Corrupt activity_blocks JSON
    const corruptParsed = parseAndValidateBackup(json);
    corruptParsed.backup!.data.study_sessions[0]!.activity_blocks = '{bad-json';
    await expect(restoreBackup(corruptParsed.backup!, 'replace')).rejects.toThrow(
      /study_sessions\[0\].*invalid activity_blocks/i
    );
    expect((await getProfile()).data?.displayName).toBe('KeepMe');
    expect((await listStudySessions()).data).toHaveLength(1);

    // 2. Duration / sum mismatch
    const mismatchParsed = parseAndValidateBackup(json);
    mismatchParsed.backup!.data.study_sessions[0]!.duration_minutes = 99;
    await expect(restoreBackup(mismatchParsed.backup!, 'replace')).rejects.toThrow(
      /study_sessions\[0\].*does not match sum/i
    );
    expect((await getProfile()).data?.displayName).toBe('KeepMe');
    expect((await listStudySessions()).data).toHaveLength(1);
  });

  it('appends activity_blocks & total_minutes to CSV and neutralises formula injection payloads', async () => {
    const sub = await createSubject({ name: '+Chemistry' });
    await createStudySession({
      subjectId: sub.data!.id,
      studyDate: '2026-12-10',
      durationMinutes: 90,
      activityBlocks: [
        { id: 'b1', purpose: 'custom', customLabel: '=CMD("calc")', minutes: 60 },
        { id: 'b2', purpose: 'video', minutes: 30 },
      ],
      notes: '@SUM(A1:A2)',
    });

    const csv = await exportStudySessionsCsv();
    const lines = csv.split('\n');
    expect(lines[0]).toBe(
      'id,study_date,subject,exam,activity_type,activity_label,duration_minutes,target_questions,correct_questions,wrong_questions,skipped_questions,notes,created_at,activity_blocks,total_minutes'
    );
    expect(lines[1]).toContain("'+Chemistry");
    expect(lines[1]).toContain("'=CMD(\"\"calc\"\")");
    expect(lines[1]).toContain("'@SUM(A1:A2)");
    expect(lines[1]).toContain('custom(=CMD(""calc"")):60|video:30",90');
  });
});
