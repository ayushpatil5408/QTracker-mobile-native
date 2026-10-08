/**
 * QTracker IndexedDB Draft Storage Engine
 * Phase 7.1: Offline Drafts & Local Persistence
 *
 * ARCHITECTURAL BOUNDARY:
 * 1. IndexedDB stores unfinished, local study session drafts ONLY.
 * 2. It is strictly device-resident and NEVER replicates to other devices or browsers.
 * 3. All operations enforce authenticated user isolation: drafts belonging to User A
 *    can never be retrieved, modified, or listed by User B.
 * 4. Anonymous users cannot save authenticated drafts.
 * 5. This storage engine does NOT cache completed study sessions or Supabase tokens.
 */

import type { StudySessionDraft, StudySessionDraftInput } from '@/types/draft';

export const DRAFT_DB_NAME = 'qtracker_offline_db';
export const DRAFT_DB_VERSION = 1;
export const DRAFT_STORE_NAME = 'study_session_drafts';

/**
 * Checks if IndexedDB is available and accessible in the current browser context.
 */
export function isIndexedDBAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return 'indexedDB' in window && window.indexedDB !== null && window.indexedDB !== undefined;
  } catch {
    return false;
  }
}

/**
 * Opens or upgrades the local QTracker IndexedDB instance.
 */
export function openDraftDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB is not available in the current browser environment.'));
      return;
    }

    try {
      const request = window.indexedDB.open(DRAFT_DB_NAME, DRAFT_DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(DRAFT_STORE_NAME)) {
          const store = db.createObjectStore(DRAFT_STORE_NAME, { keyPath: 'id' });
          store.createIndex('by_user', 'userId', { unique: false });
          store.createIndex('by_user_updated', ['userId', 'updatedAt'], { unique: false });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error || new Error('Failed to open QTracker IndexedDB draft database.'));
      };

      request.onblocked = () => {
        console.warn('[QTracker Draft Storage] IndexedDB upgrade was blocked by another tab.');
      };
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * Validates a draft object against the domain schema.
 */
export function isValidDraft(draft: unknown): draft is StudySessionDraft {
  if (!draft || typeof draft !== 'object') return false;
  const d = draft as Partial<StudySessionDraft>;
  return (
    typeof d.id === 'string' &&
    d.id.trim().length > 0 &&
    typeof d.userId === 'string' &&
    d.userId.trim().length > 0 &&
    typeof d.studyDate === 'string' &&
    typeof d.subjectId === 'string' &&
    (d.examId === null || typeof d.examId === 'string') &&
    typeof d.durationMinutes === 'number' &&
    typeof d.notes === 'string' &&
    (d.status === 'draft' || d.status === 'pending_submission') &&
    (d.clientSubmissionId === undefined ||
      d.clientSubmissionId === null ||
      typeof d.clientSubmissionId === 'string') &&
    typeof d.createdAt === 'string' &&
    typeof d.updatedAt === 'string'
  );
}

/**
 * Generates a collision-resistant unique identifier for local drafts.
 */
export function generateDraftId(userId: string): string {
  const rand = Math.random().toString(36).substring(2, 9);
  const timestamp = Date.now();
  return `draft_${userId.substring(0, 8)}_${timestamp}_${rand}`;
}

/**
 * Generates a collision-resistant unique client submission ID.
 * Scoped to user ID prefix and timestamp with randomness.
 */
export function generateClientSubmissionId(userId: string): string {
  const rand = Math.random().toString(36).substring(2, 9);
  const timestamp = Date.now();
  return `sub_${userId.substring(0, 8)}_${timestamp}_${rand}`;
}

/**
 * Persists or updates a local study session draft.
 * Enforces authenticated user ownership.
 */
export async function saveDraft(
  input: StudySessionDraftInput,
  authenticatedUserId: string
): Promise<StudySessionDraft> {
  if (!authenticatedUserId || !authenticatedUserId.trim()) {
    throw new Error('Authentication required: Anonymous users cannot create academic drafts.');
  }

  // Enforce tenant boundary
  if (input.userId && input.userId !== authenticatedUserId) {
    throw new Error('User boundary violation: Cannot save draft for another user account.');
  }

  const db = await openDraftDB();
  const now = new Date().toISOString();

  // If updating existing draft, retrieve previous createdAt and clientSubmissionId
  let existingCreatedAt: string | null = null;
  let existingClientSubmissionId: string | null = null;
  if (input.id) {
    try {
      const existing = await getDraft(input.id, authenticatedUserId);
      if (existing) {
        existingCreatedAt = existing.createdAt;
        existingClientSubmissionId = existing.clientSubmissionId ?? null;
      }
    } catch {
      // Non-fatal, use now
    }
  }

  const draft: StudySessionDraft = {
    id: input.id && input.id.trim() ? input.id : generateDraftId(authenticatedUserId),
    userId: authenticatedUserId,
    studyDate: input.studyDate,
    subjectId: input.subjectId,
    examId: input.examId ?? null,
    durationMinutes: Number(input.durationMinutes) || 60,
    targetQuestions: input.targetQuestions ?? null,
    correctQuestions: input.correctQuestions ?? null,
    wrongQuestions: input.wrongQuestions ?? null,
    skippedQuestions: input.skippedQuestions ?? null,
    notes: input.notes ?? '',
    status: input.status ?? 'draft',
    clientSubmissionId: input.clientSubmissionId ?? existingClientSubmissionId ?? null,
    createdAt: existingCreatedAt || now,
    updatedAt: now,
  };

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(DRAFT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(DRAFT_STORE_NAME);
      const request = store.put(draft);

      request.onsuccess = () => {
        resolve(draft);
      };

      request.onerror = () => {
        reject(request.error || new Error('Failed to persist draft to IndexedDB.'));
      };

      tx.oncomplete = () => {
        db.close();
      };

      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('IndexedDB transaction failed.'));
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * Retrieves a single draft by ID, strictly enforcing user ownership.
 * Returns null if not found or if the draft belongs to another user.
 */
export async function getDraft(
  id: string,
  authenticatedUserId: string
): Promise<StudySessionDraft | null> {
  if (!id || !authenticatedUserId) return null;

  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(DRAFT_STORE_NAME, 'readonly');
      const store = tx.objectStore(DRAFT_STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result;
        if (!result) {
          resolve(null);
          return;
        }

        if (!isValidDraft(result)) {
          console.warn('[QTracker Draft Storage] Corrupted draft encountered and ignored:', id);
          resolve(null);
          return;
        }

        // Enforce user isolation: Never return another user's draft
        if (result.userId !== authenticatedUserId) {
          resolve(null);
          return;
        }

        resolve(result);
      };

      request.onerror = () => {
        reject(request.error || new Error(`Failed to retrieve draft ${id}`));
      };

      tx.oncomplete = () => {
        db.close();
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export interface ListDraftsOptions {
  status?: 'draft' | 'pending_submission' | 'all';
}

/**
 * Lists drafts belonging strictly to the authenticated user,
 * ordered by updatedAt descending (newest first).
 * Defaults to status === 'draft' unless specified otherwise.
 */
export async function listDrafts(
  authenticatedUserId: string,
  options?: ListDraftsOptions
): Promise<StudySessionDraft[]> {
  if (!authenticatedUserId || !authenticatedUserId.trim()) return [];

  const db = await openDraftDB();
  const targetStatus = options?.status ?? 'draft';

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(DRAFT_STORE_NAME, 'readonly');
      const store = tx.objectStore(DRAFT_STORE_NAME);
      const userIndex = store.index('by_user');
      const request = userIndex.getAll(authenticatedUserId);

      request.onsuccess = () => {
        const rawResults = (request.result as unknown[]) || [];
        const validDrafts = rawResults
          .filter(isValidDraft)
          .filter((d) => d.userId === authenticatedUserId)
          .filter((d) => (targetStatus === 'all' ? true : d.status === targetStatus))
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

        resolve(validDrafts);
      };

      request.onerror = () => {
        reject(request.error || new Error('Failed to list user drafts.'));
      };

      tx.oncomplete = () => {
        db.close();
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * Lists all drafts belonging to user regardless of status (both 'draft' and 'pending_submission').
 */
export async function listAllDrafts(
  authenticatedUserId: string
): Promise<StudySessionDraft[]> {
  return listDrafts(authenticatedUserId, { status: 'all' });
}

/**
 * Lists only pending local submissions for the authenticated user.
 */
export async function listPendingSubmissions(
  authenticatedUserId: string
): Promise<StudySessionDraft[]> {
  return listDrafts(authenticatedUserId, { status: 'pending_submission' });
}

/**
 * Retrieves the most recent pending local submission for the authenticated user.
 */
export async function getLatestPendingSubmission(
  authenticatedUserId: string
): Promise<StudySessionDraft | null> {
  const pending = await listPendingSubmissions(authenticatedUserId);
  return pending[0] || null;
}

/**
 * Explicitly transitions an existing draft to 'pending_submission' status.
 * Assigns a stable clientSubmissionId if not already present.
 * This ID is preserved across retries and never regenerated.
 */
export async function markDraftPendingSubmission(
  id: string,
  authenticatedUserId: string,
  clientSubmissionId?: string
): Promise<StudySessionDraft> {
  if (!id || !authenticatedUserId) {
    throw new Error('Draft ID and authenticated user ID are required.');
  }

  const existing = await getDraft(id, authenticatedUserId);
  if (!existing) {
    throw new Error(`Draft ${id} not found or does not belong to user.`);
  }

  const submissionId =
    existing.clientSubmissionId ||
    clientSubmissionId ||
    generateClientSubmissionId(authenticatedUserId);

  return saveDraft(
    {
      id: existing.id,
      userId: authenticatedUserId,
      studyDate: existing.studyDate,
      subjectId: existing.subjectId,
      examId: existing.examId,
      durationMinutes: existing.durationMinutes,
      targetQuestions: existing.targetQuestions,
      correctQuestions: existing.correctQuestions,
      wrongQuestions: existing.wrongQuestions,
      skippedQuestions: existing.skippedQuestions,
      notes: existing.notes,
      status: 'pending_submission',
      clientSubmissionId: submissionId,
    },
    authenticatedUserId
  );
}

/**
 * Reverts a pending submission back to a raw draft state for continued editing.
 */
export async function markDraftAsDraft(
  id: string,
  authenticatedUserId: string
): Promise<StudySessionDraft> {
  if (!id || !authenticatedUserId) {
    throw new Error('Draft ID and authenticated user ID are required.');
  }

  const existing = await getDraft(id, authenticatedUserId);
  if (!existing) {
    throw new Error(`Draft ${id} not found or does not belong to user.`);
  }

  return saveDraft(
    {
      id: existing.id,
      userId: authenticatedUserId,
      studyDate: existing.studyDate,
      subjectId: existing.subjectId,
      examId: existing.examId,
      durationMinutes: existing.durationMinutes,
      targetQuestions: existing.targetQuestions,
      correctQuestions: existing.correctQuestions,
      wrongQuestions: existing.wrongQuestions,
      skippedQuestions: existing.skippedQuestions,
      notes: existing.notes,
      status: 'draft',
      clientSubmissionId: existing.clientSubmissionId,
    },
    authenticatedUserId
  );
}

/**
 * Retrieves the most recent unfinished draft for the authenticated user.
 */
export async function getLatestDraft(
  authenticatedUserId: string
): Promise<StudySessionDraft | null> {
  const drafts = await listDrafts(authenticatedUserId);
  return drafts[0] || null;
}

/**
 * Deletes a draft from IndexedDB after verifying user ownership.
 */
export async function deleteDraft(
  id: string,
  authenticatedUserId: string
): Promise<boolean> {
  if (!id || !authenticatedUserId) return false;

  const existing = await getDraft(id, authenticatedUserId);
  if (!existing) {
    // Already deleted or belongs to someone else
    return false;
  }

  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(DRAFT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(DRAFT_STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = () => {
        reject(request.error || new Error(`Failed to delete draft ${id}`));
      };

      tx.oncomplete = () => {
        db.close();
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * Clears all drafts belonging to a specific authenticated user.
 */
export async function clearUserDrafts(
  authenticatedUserId: string
): Promise<number> {
  if (!authenticatedUserId) return 0;

  const userDrafts = await listAllDrafts(authenticatedUserId);
  if (userDrafts.length === 0) return 0;

  const db = await openDraftDB();

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(DRAFT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(DRAFT_STORE_NAME);
      let deletedCount = 0;

      for (const draft of userDrafts) {
        store.delete(draft.id);
        deletedCount++;
      }

      tx.oncomplete = () => {
        db.close();
        resolve(deletedCount);
      };

      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Failed to clear user drafts.'));
      };
    } catch (err) {
      db.close();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}
