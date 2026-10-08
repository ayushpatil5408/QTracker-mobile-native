import type { PostgrestError } from '@supabase/supabase-js';

/**
 * Maps raw database and PostgREST errors into safe, user-friendly domain messages.
 * Prevents raw SQL, table internals, and constraint names from leaking to the UI.
 */
export function formatErrorMessage(
  error: PostgrestError | Error | unknown,
  entityContext: 'subject' | 'exam' | 'session' | 'notification' | 'profile' | 'general' = 'general'
): string {
  if (!error) return 'An unexpected error occurred.';

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const pgError = error as PostgrestError;
    const code = pgError.code;
    const message = pgError.message || '';
    const details = pgError.details || '';

    // 23505: Unique violation
    if (code === '23505') {
      if (entityContext === 'subject' || message.includes('subjects') || details.includes('subjects')) {
        return 'An active subject with this name already exists.';
      }
      if (entityContext === 'exam' || message.includes('exams') || details.includes('exams')) {
        return 'An active exam with this name already exists.';
      }
      return 'A record with this information already exists.';
    }

    // 23503: Foreign key violation / Cross-ownership violation / Delete restrict
    if (code === '23503') {
      const isDeleteOrUpdateRestrict =
        message.includes('update or delete on table') ||
        details.includes('is still referenced from table') ||
        message.includes('violates foreign key constraint');

      if (isDeleteOrUpdateRestrict && (details.includes('fk_sessions_exam_ownership') || message.includes('exams') || entityContext === 'exam')) {
        return 'Cannot delete exam because historical study sessions still reference it. Archive the exam instead.';
      }
      if (isDeleteOrUpdateRestrict && (details.includes('fk_sessions_subject_ownership') || message.includes('subjects') || entityContext === 'subject')) {
        return 'Cannot delete subject because historical study sessions still reference it. Archive the subject instead.';
      }

      if (details.includes('fk_sessions_subject_ownership') || details.includes('subject_id')) {
        return 'The selected subject does not exist or does not belong to your account.';
      }
      if (details.includes('fk_sessions_exam_ownership') || details.includes('exam_id')) {
        return 'The selected exam does not exist or does not belong to your account.';
      }
      return 'Referenced record was not found or does not belong to your account.';
    }

    // 23514: Check constraint violation
    if (code === '23514') {
      if (message.includes('check_duration_positive') || details.includes('check_duration_positive')) {
        return 'Study duration must be greater than zero minutes.';
      }
      if (message.includes('target_questions') || details.includes('target_questions')) {
        return 'Question target cannot be negative.';
      }
      if (message.includes('correct_questions') || details.includes('correct_questions')) {
        return 'Correct questions count cannot be negative.';
      }
      if (message.includes('wrong_questions') || details.includes('wrong_questions')) {
        return 'Wrong questions count cannot be negative.';
      }
      if (message.includes('skipped_questions') || details.includes('skipped_questions')) {
        return 'Skipped questions count cannot be negative.';
      }
      return 'Entered values violate database validation constraints.';
    }

    // 42501: Insufficient privilege (RLS violation)
    if (code === '42501') {
      return 'Access denied. You do not have permission to modify this record.';
    }

    // PGRST116: JSON object requested, multiple or 0 rows returned
    if (code === 'PGRST116') {
      return 'Requested record was not found.';
    }

    // PGRST301: JWT expired or invalid
    if (code === 'PGRST301') {
      return 'Your session has expired. Please sign in again.';
    }

    // PGRST205: Table not found in schema cache (uninitialized database)
    if (code === 'PGRST205' || message.includes('schema cache')) {
      return 'Database tables are not initialized yet. Please execute supabase/full_schema.sql in your Supabase SQL Editor.';
    }

    if (pgError.message) {
      return pgError.message;
    }
  }

  if (error instanceof Error) {
    if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      return 'Unable to reach the database. Please verify your connection.';
    }
    return error.message;
  }

  return 'An unexpected database error occurred. Please try again.';
}
