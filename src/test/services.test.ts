import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SqlJsMemoryAdapter } from '@/db/sqlJsAdapter';
import { setDatabaseForTesting, resetDatabaseForTesting } from '@/db';
import { clearRepositoryCache } from '@/data/repositories';
import {
  createSubject,
  listSubjects,
  archiveSubject,
  deleteSubject,
  createExam,
  listExams,
  archiveExam,
  deleteExam,
  createStudySession,
  listStudySessions,
  updateStudySession,
  deleteStudySession,
  getProfile,
  upsertProfile,
  updateProfile,
  listNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  getNotificationPreferences,
  updateNotificationPreferences,
  formatErrorMessage,
} from '@/services';

describe('SQLite Service Layer (Phase 3)', () => {
  beforeEach(async () => {
    clearRepositoryCache();
    const adapter = await SqlJsMemoryAdapter.create();
    await setDatabaseForTesting(adapter);
  });

  afterEach(async () => {
    await resetDatabaseForTesting();
    clearRepositoryCache();
  });

  describe('Profile Service', () => {
    it('returns null before onboarding and persists upsert/update', async () => {
      const initial = await getProfile();
      expect(initial.data).toBeNull();
      expect(initial.error).toBeNull();

      const created = await upsertProfile({
        displayName: 'Ayush',
        timezone: 'Asia/Kolkata',
      });
      expect(created.error).toBeNull();
      expect(created.data?.displayName).toBe('Ayush');
      expect(created.data?.timezone).toBe('Asia/Kolkata');

      const updated = await updateProfile({ displayName: 'Ayush P.' });
      expect(updated.error).toBeNull();
      expect(updated.data?.displayName).toBe('Ayush P.');
    });

    it('rejects empty display name on upsert', async () => {
      const res = await upsertProfile({ displayName: '   ' });
      expect(res.data).toBeNull();
      expect(res.error).toMatch(/required/i);
    });
  });

  describe('Subjects & Exams Services', () => {
    it('creates, lists, archives, and blocks deleting subjects with sessions', async () => {
      const s1 = await createSubject({ name: 'Physics' });
      expect(s1.error).toBeNull();
      expect(s1.data?.status).toBe('active');

      const empty = await createSubject({ name: '   ' });
      expect(empty.data).toBeNull();
      expect(empty.error).toMatch(/empty/i);

      const dup = await createSubject({ name: 'physics' });
      expect(dup.data).toBeNull();
      expect(dup.error).toMatch(/already exists/i);

      await createStudySession({
        subjectId: s1.data!.id,
        studyDate: '2026-12-05',
        durationMinutes: 45,
      });

      const delBlocked = await deleteSubject(s1.data!.id);
      expect(delBlocked.error).toMatch(/archive/i);

      const archived = await archiveSubject(s1.data!.id);
      expect(archived.data?.status).toBe('archived');

      const activeList = await listSubjects({ status: 'active' });
      expect(activeList.data).toHaveLength(0);
    });

    it('creates, archives, and deletes exams (setting session exam_id to null)', async () => {
      const sub = await createSubject({ name: 'Chemistry' });
      const exam = await createExam({ name: 'NEET UG', targetDate: '2027-05-01' });
      expect(exam.error).toBeNull();
      expect(exam.data?.targetDate).toBe('2027-05-01');

      const sess = await createStudySession({
        subjectId: sub.data!.id,
        examId: exam.data!.id,
        studyDate: '2026-12-05',
        durationMinutes: 60,
      });
      expect(sess.data?.examId).toBe(exam.data!.id);

      const archived = await archiveExam(exam.data!.id);
      expect(archived.data?.status).toBe('archived');

      const allExams = await listExams();
      expect(allExams.data).toHaveLength(1);

      await deleteExam(exam.data!.id);
      const afterDelete = await listStudySessions();
      expect(afterDelete.data?.[0]?.examId).toBeNull();
    });
  });

  describe('Study Sessions Service', () => {
    it('validates duration and question counts and supports CRUD', async () => {
      const sub = await createSubject({ name: 'Mathematics' });

      const badDur = await createStudySession({
        subjectId: sub.data!.id,
        studyDate: '2026-12-05',
        durationMinutes: 0,
      });
      expect(badDur.error).toMatch(/greater than zero/i);

      const badSum = await createStudySession({
        subjectId: sub.data!.id,
        studyDate: '2026-12-05',
        durationMinutes: 30,
        targetQuestions: 10,
        correctQuestions: 7,
        wrongQuestions: 4,
      });
      expect(badSum.error).toMatch(/cannot exceed target/i);

      const created = await createStudySession({
        subjectId: sub.data!.id,
        studyDate: '2026-12-05',
        durationMinutes: 90,
        targetQuestions: 30,
        correctQuestions: 22,
        wrongQuestions: 5,
        skippedQuestions: 3,
        notes: 'Mock test',
      });
      expect(created.error).toBeNull();
      expect(created.data?.durationMinutes).toBe(90);

      const updated = await updateStudySession(created.data!.id, {
        durationMinutes: 100,
        notes: 'Updated note',
      });
      expect(updated.data?.durationMinutes).toBe(100);
      expect(updated.data?.notes).toBe('Updated note');

      const del = await deleteStudySession(created.data!.id);
      expect(del.error).toBeNull();
      const list = await listStudySessions();
      expect(list.data).toHaveLength(0);
    });
  });

  describe('Notifications & Preferences Services', () => {
    it('creates, deduplicates, and marks notifications as read', async () => {
      const n1 = await createNotification({
        type: 'accuracy_decline',
        title: 'Accuracy Drop',
        body: 'Dropped by 12%',
        severity: 'warning',
        alertFingerprint: 'acc:2026-12-05',
      });
      expect(n1.data).not.toBeNull();

      const n2 = await createNotification({
        type: 'accuracy_decline',
        title: 'Accuracy Drop',
        body: 'Dropped by 12%',
        severity: 'warning',
        alertFingerprint: 'acc:2026-12-05',
      });
      expect(n2.data).toBeNull();
      expect(n2.error).toBeNull();

      await markNotificationRead(n1.data!.id);
      const unread = await listNotifications({ unreadOnly: true });
      expect(unread.data).toHaveLength(0);

      await createNotification({
        type: 'system',
        title: 'System',
        body: 'Backup reminder',
      });
      const marked = await markAllNotificationsRead();
      expect(marked.data).toBe(1);
    });

    it('reads and updates local notification preferences', async () => {
      const prefs = await getNotificationPreferences();
      expect(prefs.data?.accuracyAlerts).toBe(true);
      expect(prefs.data?.dailyReminderTime).toBe('20:00');

      const updated = await updateNotificationPreferences({
        accuracyAlerts: false,
        dailyTargetMinutes: 180,
        dailyReminderEnabled: true,
        dailyReminderTime: '19:30',
      });
      expect(updated.data?.accuracyAlerts).toBe(false);
      expect(updated.data?.dailyTargetMinutes).toBe(180);
      expect(updated.data?.dailyReminderEnabled).toBe(true);
      expect(updated.data?.dailyReminderTime).toBe('19:30');
    });
  });

  describe('Error Formatter', () => {
    it('maps SQLite constraint messages to friendly errors', () => {
      expect(
        formatErrorMessage(new Error('UNIQUE constraint failed: subjects.name'), 'subject')
      ).toMatch(/subject with this name already exists/i);
      expect(
        formatErrorMessage(new Error('FOREIGN KEY constraint failed'), 'subject')
      ).toMatch(/Archive the subject/i);
    });
  });
});
