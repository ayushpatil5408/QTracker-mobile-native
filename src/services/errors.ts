/**
 * Maps raw SQLite and service errors into safe, user-friendly domain messages.
 * Prevents raw SQL, table internals, and constraint names from leaking to the UI.
 */
export function formatErrorMessage(
  error: Error | unknown,
  entityContext:
    | 'subject'
    | 'exam'
    | 'session'
    | 'notification'
    | 'profile'
    | 'general' = 'general'
): string {
  if (!error) return 'An unexpected error occurred.';

  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);

  // SQLite UNIQUE constraint violation
  if (message.includes('UNIQUE constraint failed')) {
    if (entityContext === 'subject' || message.includes('subjects')) {
      return 'An active subject with this name already exists.';
    }
    if (entityContext === 'exam' || message.includes('exams')) {
      return 'An active exam with this name already exists.';
    }
    return 'A record with this information already exists.';
  }

  // SQLite FOREIGN KEY constraint violation
  if (message.includes('FOREIGN KEY constraint failed')) {
    if (entityContext === 'subject') {
      return 'Cannot delete subject because historical study sessions still reference it. Archive the subject instead.';
    }
    if (entityContext === 'exam') {
      return 'Cannot delete exam because historical study sessions still reference it. Archive the exam instead.';
    }
    return 'Referenced record was not found.';
  }

  // SQLite CHECK constraint violation
  if (message.includes('CHECK constraint failed')) {
    if (message.includes('duration_minutes')) {
      return 'Study duration must be greater than zero minutes.';
    }
    if (message.includes('target_questions')) {
      return 'Question counts cannot exceed the target question count or be negative.';
    }
    return 'Entered values violate database validation constraints.';
  }

  if (message) {
    return message;
  }

  return 'An unexpected database error occurred. Please try again.';
}
