/**
 * QTracker Study Session Draft Domain Types
 * Phase 7.1: Offline Drafts & Local Persistence
 *
 * ARCHITECTURAL RULE:
 * A StudySessionDraft is a local, device-resident, unfinished form snapshot.
 * It is NOT a canonical StudySession and must NEVER be inserted into or counted
 * alongside PostgreSQL study_sessions until explicitly and successfully submitted.
 */

export interface StudySessionDraft {
  /** Unique local identifier for this draft (e.g. `draft_<timestamp>_<rand>`) */
  id: string;

  /** Authenticated user ID owning this draft. Enforces local multi-tenant isolation. */
  userId: string;

  /** Academic date of the session (YYYY-MM-DD) */
  studyDate: string;

  /** Associated subject ID */
  subjectId: string;

  /** Optional exam stream ID. Null represents general study without an exam. */
  examId: string | null;

  /** Planned or recorded duration in minutes (positive integer) */
  durationMinutes: number;

  /** Target question quota, if set */
  targetQuestions: number | null;

  /** Number of questions answered correctly */
  correctQuestions: number | null;

  /** Number of questions answered incorrectly */
  wrongQuestions: number | null;

  /** Number of questions skipped */
  skippedQuestions: number | null;

  /** User notes and high-yield observations */
  notes: string;

  /** Local draft or pending submission status */
  status: 'draft' | 'pending_submission';

  /**
   * Stable client-generated idempotency identifier.
   * Generated once when transitioning to pending_submission; never mutated across retries.
   */
  clientSubmissionId?: string | null;

  /** ISO creation timestamp */
  createdAt: string;

  /** ISO last updated timestamp */
  updatedAt: string;
}

export type StudySessionDraftInput = {
  id?: string;
  userId?: string;
  studyDate: string;
  subjectId: string;
  examId?: string | null;
  durationMinutes: number;
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
  notes?: string;
  status?: 'draft' | 'pending_submission';
  clientSubmissionId?: string | null;
};
