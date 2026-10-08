import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type {
  StudySession,
  StudySessionWithRelations,
  SessionFilter,
  ServiceResult,
  CreateStudySessionInput,
  UpdateStudySessionInput,
} from '@/types';
import { formatErrorMessage } from './errors';
import { requireAuthenticatedUserId, getAuthenticatedUserId } from './authContext';

type SessionRow = Database['public']['Tables']['study_sessions']['Row'];

interface RawSessionWithRelations extends Omit<SessionRow, 'client_submission_id'> {
  client_submission_id?: string | null;
  subjects?: {
    id: string;
    name: string;
    status: 'active' | 'archived';
  } | null;
  exams?: {
    id: string;
    name: string;
    status: 'active' | 'archived';
    target_date: string | null;
  } | null;
}

export const STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX =
  'idx_study_sessions_user_client_submission_id';

/**
 * Checks whether an error is specifically a PostgreSQL 23505 unique_violation
 * against the user-scoped client_submission_id constraint.
 */
export function isClientSubmissionIdUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as {
    code?: string;
    message?: string;
    details?: string;
    constraint?: string;
  };

  const code = err.code;
  const message = err.message ?? (error instanceof Error ? error.message : '');
  const details = err.details ?? '';
  const constraint = err.constraint ?? '';

  const is23505 = code === '23505' || message.includes('23505');
  if (!is23505) {
    return false;
  }

  return (
    constraint === STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX ||
    message.includes(STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX) ||
    details.includes(STUDY_SESSION_CLIENT_SUBMISSION_ID_UNIQUE_INDEX) ||
    message.includes('client_submission_id') ||
    details.includes('client_submission_id')
  );
}

export function mapSessionRowToDomain(
  row: RawSessionWithRelations
): StudySessionWithRelations {
  return {
    id: row.id,
    userId: row.user_id,
    subjectId: row.subject_id,
    examId: row.exam_id,
    studyDate: row.study_date,
    durationMinutes: row.duration_minutes,
    targetQuestions: row.target_questions,
    correctQuestions: row.correct_questions,
    wrongQuestions: row.wrong_questions,
    skippedQuestions: row.skipped_questions,
    notes: row.notes,
    clientSubmissionId: row.client_submission_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    subject: row.subjects
      ? {
          id: row.subjects.id,
          name: row.subjects.name,
          status: row.subjects.status,
        }
      : null,
    exam: row.exams
      ? {
          id: row.exams.id,
          name: row.exams.name,
          status: row.exams.status,
          targetDate: row.exams.target_date,
        }
      : null,
  };
}

/**
 * Lists study sessions for the authenticated user, applying optional filters.
 * Joined with subjects and exams.
 */
export async function listStudySessions(
  filter?: SessionFilter,
  explicitUserId?: string
): Promise<ServiceResult<StudySessionWithRelations[]>> {
  if (!isSupabaseConfigured()) {
    return { data: [], error: null };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: [], error: null };
  }

  try {
    let query = supabase
      .from('study_sessions')
      .select('*, subjects(id, name, status), exams(id, name, status, target_date)')
      .eq('user_id', userId);

    if (filter?.subjectId) {
      query = query.eq('subject_id', filter.subjectId);
    }

    if (filter?.examId !== undefined) {
      if (filter.examId === null) {
        query = query.is('exam_id', null);
      } else {
        query = query.eq('exam_id', filter.examId);
      }
    }

    if (filter?.startDate) {
      query = query.gte('study_date', filter.startDate);
    }

    if (filter?.endDate) {
      query = query.lte('study_date', filter.endDate);
    }

    query = query
      .order('study_date', { ascending: false })
      .order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'session') };
    }

    const sessions = ((data as unknown as RawSessionWithRelations[]) ?? []).map(
      mapSessionRowToDomain
    );
    return { data: sessions, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

/**
 * Retrieves a single study session by ID with relation context.
 */
export async function getStudySession(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<StudySessionWithRelations>> {
  if (!isSupabaseConfigured()) {
    return { data: null, error: 'Database is not configured.' };
  }

  const userId = await getAuthenticatedUserId(explicitUserId);
  if (!userId) {
    return { data: null, error: 'Authentication required.' };
  }

  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .select('*, subjects(id, name, status), exams(id, name, status, target_date)')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'session') };
    }

    return {
      data: mapSessionRowToDomain(data as unknown as RawSessionWithRelations),
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

/**
 * Creates a new study session in the persistent database.
 * Enforces duration > 0 and non-negative question values.
 * Exam association is optional.
 */
export async function createStudySession(
  input: CreateStudySessionInput,
  explicitUserId?: string
): Promise<ServiceResult<StudySession>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  if (!input.subjectId) {
    return { data: null, error: 'A valid subject is required.' };
  }

  if (!input.studyDate) {
    return { data: null, error: 'Study date is required.' };
  }

  if (!input.durationMinutes || input.durationMinutes <= 0) {
    return { data: null, error: 'Duration must be greater than zero minutes.' };
  }

  if (input.targetQuestions != null && input.targetQuestions < 0) {
    return { data: null, error: 'Target questions cannot be negative.' };
  }
  if (input.correctQuestions != null && input.correctQuestions < 0) {
    return { data: null, error: 'Correct questions cannot be negative.' };
  }
  if (input.wrongQuestions != null && input.wrongQuestions < 0) {
    return { data: null, error: 'Wrong questions cannot be negative.' };
  }
  if (input.skippedQuestions != null && input.skippedQuestions < 0) {
    return { data: null, error: 'Skipped questions cannot be negative.' };
  }

  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        exam_id: input.examId ?? null,
        study_date: input.studyDate,
        duration_minutes: Math.round(input.durationMinutes),
        target_questions: input.targetQuestions ?? null,
        correct_questions: input.correctQuestions ?? null,
        wrong_questions: input.wrongQuestions ?? null,
        skipped_questions: input.skippedQuestions ?? null,
        notes: input.notes?.trim() || null,
        client_submission_id: input.clientSubmissionId ?? null,
      })
      .select('*')
      .single();

    if (error) {
      // If error is unique constraint violation on (user_id, client_submission_id),
      // the session was previously committed by PostgreSQL but client missed the response.
      // Reconcile by querying the existing canonical record.
      if (input.clientSubmissionId && isClientSubmissionIdUniqueViolation(error)) {
        const { data: existing, error: fetchErr } = await supabase
          .from('study_sessions')
          .select('*')
          .eq('user_id', userId)
          .eq('client_submission_id', input.clientSubmissionId)
          .single();

        if (!fetchErr && existing) {
          return { data: mapSessionRowToDomain(existing), error: null };
        }
      }
      return { data: null, error: formatErrorMessage(error, 'session') };
    }

    return { data: mapSessionRowToDomain(data), error: null };
  } catch (err) {
    if (input.clientSubmissionId && isClientSubmissionIdUniqueViolation(err)) {
      const { data: existing, error: fetchErr } = await supabase
        .from('study_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('client_submission_id', input.clientSubmissionId)
        .single();

      if (!fetchErr && existing) {
        return { data: mapSessionRowToDomain(existing), error: null };
      }
    }
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

/**
 * Updates an existing study session.
 * Enforces duration > 0 and non-negative question values.
 * Allows reassigning subject or exam (including removing exam association with null).
 */
export async function updateStudySession(
  id: string,
  input: UpdateStudySessionInput,
  explicitUserId?: string
): Promise<ServiceResult<StudySessionWithRelations>> {
  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  if (input.durationMinutes !== undefined && input.durationMinutes <= 0) {
    return { data: null, error: 'Duration must be greater than zero minutes.' };
  }

  if (input.targetQuestions != null && input.targetQuestions < 0) {
    return { data: null, error: 'Target questions cannot be negative.' };
  }
  if (input.correctQuestions != null && input.correctQuestions < 0) {
    return { data: null, error: 'Correct questions cannot be negative.' };
  }
  if (input.wrongQuestions != null && input.wrongQuestions < 0) {
    return { data: null, error: 'Wrong questions cannot be negative.' };
  }
  if (input.skippedQuestions != null && input.skippedQuestions < 0) {
    return { data: null, error: 'Skipped questions cannot be negative.' };
  }
  if (input.studyDate !== undefined && !input.studyDate.trim()) {
    return { data: null, error: 'Study date is required.' };
  }

  const updates: Partial<Database['public']['Tables']['study_sessions']['Update']> = {
    updated_at: new Date().toISOString(),
  };

  if (input.subjectId !== undefined) updates.subject_id = input.subjectId;
  if (input.examId !== undefined) updates.exam_id = input.examId ?? null;
  if (input.studyDate !== undefined) updates.study_date = input.studyDate;
  if (input.durationMinutes !== undefined) {
    updates.duration_minutes = Math.round(input.durationMinutes);
  }
  if (input.targetQuestions !== undefined) {
    updates.target_questions = input.targetQuestions ?? null;
  }
  if (input.correctQuestions !== undefined) {
    updates.correct_questions = input.correctQuestions ?? null;
  }
  if (input.wrongQuestions !== undefined) {
    updates.wrong_questions = input.wrongQuestions ?? null;
  }
  if (input.skippedQuestions !== undefined) {
    updates.skipped_questions = input.skippedQuestions ?? null;
  }
  if (input.notes !== undefined) {
    updates.notes = input.notes?.trim() || null;
  }

  try {
    const { data, error } = await supabase
      .from('study_sessions')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*, subjects(id, name, status), exams(id, name, status, target_date)')
      .single();

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'session') };
    }

    return {
      data: mapSessionRowToDomain(data as unknown as RawSessionWithRelations),
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}

/**
 * Permanently deletes a study session belonging to the authenticated user.
 */
export async function deleteStudySession(
  id: string,
  explicitUserId?: string
): Promise<ServiceResult<boolean>> {
  if (!id || !id.trim()) {
    return { data: null, error: 'Session ID is required.' };
  }

  const { userId, error: authError } = await requireAuthenticatedUserId(explicitUserId);
  if (authError || !userId) {
    return { data: null, error: authError };
  }

  try {
    const { error } = await supabase
      .from('study_sessions')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) {
      return { data: null, error: formatErrorMessage(error, 'session') };
    }

    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: formatErrorMessage(err, 'session') };
  }
}
