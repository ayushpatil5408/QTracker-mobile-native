import type { DatabaseAdapter } from '@/db/adapter';
import type { Repositories } from '../types';
import { SqliteProfileRepository } from './profileRepository';
import { SqliteSubjectRepository } from './subjectRepository';
import { SqliteExamRepository } from './examRepository';
import { SqliteStudySessionRepository } from './studySessionRepository';
import { SqliteNotificationRepository } from './notificationRepository';
import { SqlitePreferencesRepository } from './preferencesRepository';
import { SqliteDraftRepository } from './draftRepository';

export function createSqliteRepositories(db: DatabaseAdapter): Repositories {
  return {
    profile: new SqliteProfileRepository(db),
    subjects: new SqliteSubjectRepository(db),
    exams: new SqliteExamRepository(db),
    studySessions: new SqliteStudySessionRepository(db),
    notifications: new SqliteNotificationRepository(db),
    preferences: new SqlitePreferencesRepository(db),
    drafts: new SqliteDraftRepository(db),
  };
}
