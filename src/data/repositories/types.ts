import type {
  User,
  Subject,
  Exam,
  StudySession,
  StudySessionWithRelations,
  SessionFilter,
  Notification,
  NotificationType,
  NotificationSeverity,
  NotificationPreferences,
  EntityStatus,
  CreateSubjectInput,
  UpdateSubjectInput,
  CreateExamInput,
  UpdateExamInput,
  CreateStudySessionInput,
  UpdateStudySessionInput,
  StudyActivityType,
  ActivityBlock,
} from '@/types';
import type { StudySessionDraft } from '@/types/draft';

export const LOCAL_USER_ID = 'local-user';

export interface LocalNotificationPreferences extends NotificationPreferences {
  notificationsEnabled: boolean;
  dailyTargetQuestions: number | null;
  dailyTargetMinutes: number | null;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;
  weeklyBackupReminderEnabled: boolean;
  updatedAt: string;
}

export interface UpsertProfileInput {
  displayName: string;
  timezone: string;
}

export interface CreateNotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  severity: NotificationSeverity;
  relatedDate?: string | null;
  alertFingerprint?: string | null;
}

export interface ListSessionsOptions {
  filters?: SessionFilter;
  limit?: number;
  offset?: number;
}

export interface UpsertDraftInput {
  id: string;
  subjectId: string;
  examId: string | null;
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  studyDate: string;
  durationMinutes: number;
  targetQuestions: number | null;
  correctQuestions: number | null;
  wrongQuestions: number | null;
  skippedQuestions: number | null;
  notes: string;
  createdAt?: string;
}

export interface ProfileRepository {
  get(): Promise<User | null>;
  upsert(input: UpsertProfileInput): Promise<User>;
  update(patch: Partial<UpsertProfileInput>): Promise<User>;
}

export interface SubjectRepository {
  list(status?: EntityStatus): Promise<Subject[]>;
  getById(id: string): Promise<Subject | null>;
  create(input: CreateSubjectInput & { color?: string | null; icon?: string | null }): Promise<Subject>;
  update(id: string, input: UpdateSubjectInput & { color?: string | null; icon?: string | null }): Promise<Subject>;
  delete(id: string): Promise<void>;
  countSessions(id: string): Promise<number>;
}

export interface ExamRepository {
  list(status?: EntityStatus): Promise<Exam[]>;
  getById(id: string): Promise<Exam | null>;
  create(input: CreateExamInput): Promise<Exam>;
  update(id: string, input: UpdateExamInput): Promise<Exam>;
  delete(id: string): Promise<void>;
  countSessions(id: string): Promise<number>;
}

export interface StudySessionRepository {
  list(options?: ListSessionsOptions): Promise<StudySessionWithRelations[]>;
  getById(id: string): Promise<StudySessionWithRelations | null>;
  create(input: CreateStudySessionInput): Promise<StudySession>;
  update(id: string, input: UpdateStudySessionInput): Promise<StudySession>;
  delete(id: string): Promise<void>;
  count(filters?: SessionFilter): Promise<number>;
}

export interface NotificationRepository {
  list(unreadOnly?: boolean): Promise<Notification[]>;
  unreadCount(): Promise<number>;
  create(input: CreateNotificationInput): Promise<Notification | null>;
  markAsRead(id: string): Promise<Notification>;
  markAllAsRead(): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface PreferencesRepository {
  get(): Promise<LocalNotificationPreferences>;
  update(
    patch: Partial<Omit<LocalNotificationPreferences, 'userId' | 'emailEnabled' | 'updatedAt'>>
  ): Promise<LocalNotificationPreferences>;
}

export interface DraftRepository {
  list(): Promise<StudySessionDraft[]>;
  getById(id: string): Promise<StudySessionDraft | null>;
  getLatest(): Promise<StudySessionDraft | null>;
  upsert(input: UpsertDraftInput): Promise<StudySessionDraft>;
  delete(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export interface Repositories {
  profile: ProfileRepository;
  subjects: SubjectRepository;
  exams: ExamRepository;
  studySessions: StudySessionRepository;
  notifications: NotificationRepository;
  preferences: PreferencesRepository;
  drafts: DraftRepository;
}
