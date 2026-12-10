/**
 * QTracker Domain Models and Type Definitions
 * Source of Truth: QTracker Master PRD
 */

export interface User {
  id: string;
  displayName: string;
  email: string | null;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export type EntityStatus = 'active' | 'archived';

export type StudyActivityType =
  | 'question_solving'
  | 'video_lecture'
  | 'note_making'
  | 'revision'
  | 'reading'
  | 'mock_test'
  | 'other';

export type ActivityPurpose = 'mcq' | 'video' | 'notes' | 'revision' | 'custom';

export interface ActivityBlock {
  id: string;
  purpose: ActivityPurpose;
  customLabel?: string | null;
  minutes: number;
}

export interface Subject {
  id: string;
  userId: string;
  name: string;
  status: EntityStatus;
  color?: string | null;
  icon?: string | null;
  createdAt: string;
}

export interface Exam {
  id: string;
  userId: string;
  name: string;
  status: EntityStatus;
  targetDate?: string | null;
  createdAt: string;
}

/**
 * StudySession Entity
 * Note: examId is strictly nullable. Exam association is optional.
 */
export interface StudySession {
  id: string;
  userId: string;
  subjectId: string;
  examId: string | null; // NULLABLE: A session is valid without an exam
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  studyDate: string; // ISO date string (YYYY-MM-DD)
  durationMinutes: number; // Positive integer
  targetQuestions: number | null;
  correctQuestions: number | null;
  wrongQuestions: number | null;
  skippedQuestions: number | null;
  notes: string | null;
  clientSubmissionId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudySessionWithRelations extends StudySession {
  subject?: {
    id: string;
    name: string;
    status: EntityStatus;
  } | null;
  exam?: {
    id: string;
    name: string;
    status: EntityStatus;
    targetDate?: string | null;
  } | null;
}

export type NotificationType =
  | 'accuracy_decline'
  | 'study_time_decline'
  | 'volume_decline'
  | 'consistency_decline'
  | 'system';

export type NotificationSeverity = 'info' | 'warning' | 'alert';

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  severity: NotificationSeverity;
  relatedDate: string | null;
  alertFingerprint?: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  accuracyAlerts: boolean;
  timeAlerts: boolean;
  volumeAlerts: boolean;
  consistencyAlerts: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
}

/**
 * Analytics and Derived Metrics Types
 */
export type TimeWindow = 'today' | 'week' | 'month' | 'custom' | 'all_time';

export interface DerivedMetrics {
  /** Attempted = correct + wrong */
  attempted: number;
  /** Outcome total = correct + wrong + skipped */
  questionOutcomeTotal: number;
  /** Accuracy = (correct / attempted) * 100, null if attempted === 0 */
  accuracy: number | null;
  /** Attempt rate = (attempted / target) * 100, null if target <= 0 */
  attemptRate: number | null;
  /** Target completion = (attempted / target) * 100 capped at 100%, null if target <= 0 */
  targetCompletion: number | null;
  /** Correct rate = (correct / target) * 100, null if target <= 0 */
  correctRate: number | null;
  /** Wrong rate = (wrong / attempted) * 100, null if attempted === 0 */
  wrongRate: number | null;
  /** Skip rate = (skipped / questionOutcomeTotal) * 100, null if questionOutcomeTotal === 0 */
  skipRate: number | null;
  /** Questions per hour = attempted / (durationMinutes / 60), null if duration <= 0 */
  questionsPerHour: number | null;
  /** Correct questions per hour = correct / (durationMinutes / 60), null if duration <= 0 */
  correctQuestionsPerHour: number | null;
}

export type PurposeTotals = Record<ActivityPurpose, number>;

export interface PeriodSummary {
  totalStudyMinutes: number;
  mcqMinutes: number;
  purposeTotals: PurposeTotals;
  totalSessions: number;
  activeStudyDays: number;
  metrics: DerivedMetrics;
}

export interface SessionFilter {
  subjectId?: string | null;
  examId?: string | null; // undefined = all, null = 'no exam' specifically
  startDate?: string | null;
  endDate?: string | null;
}

/**
 * Service Layer Inputs and Result Types
 */
export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

export interface CreateSubjectInput {
  name: string;
  status?: EntityStatus;
}

export interface UpdateSubjectInput {
  name?: string;
  status?: EntityStatus;
}

export interface CreateExamInput {
  name: string;
  status?: EntityStatus;
  targetDate?: string | null;
}

export interface UpdateExamInput {
  name?: string;
  status?: EntityStatus;
  targetDate?: string | null;
}

export interface CreateStudySessionInput {
  subjectId: string;
  examId?: string | null;
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  studyDate: string; // YYYY-MM-DD
  durationMinutes: number;
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
  notes?: string | null;
  clientSubmissionId?: string | null;
}

export interface UpdateStudySessionInput {
  subjectId?: string;
  examId?: string | null;
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  studyDate?: string;
  durationMinutes?: number;
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
  notes?: string | null;
}

export * from './analytics';
export * from './alerts';
export * from './draft';
