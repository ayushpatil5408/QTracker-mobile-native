import { useState, useEffect, useRef, useCallback } from 'react';
import type { StudySessionDraft } from '@/types/draft';
import type { StudySession } from '@/types';
import {
  saveDraft,
  getDraft,
  getLatestDraft,
  getLatestPendingSubmission,
  deleteDraft,
  generateClientSubmissionId,
  isIndexedDBAvailable,
} from '@/lib/draftStorage';
import { createStudySession } from '@/services/studySessions';
import { getAuthenticatedUserId } from '@/services/authContext';
import { useOnlineStatus } from './useOnlineStatus';

export interface FormValues {
  studyDate: string;
  subjectId: string;
  examId: string | null;
  durationMinutes: number | '';
  targetQuestions: number | '';
  correctQuestions: number | '';
  wrongQuestions: number | '';
  skippedQuestions: number | '';
  notes: string;
}

interface UseDraftManagerOptions {
  userId: string | null | undefined;
  formValues: FormValues;
  onRestoreDraft: (draft: StudySessionDraft) => void;
  debounceMs?: number;
}

export function useDraftManager({
  userId,
  formValues,
  onRestoreDraft,
  debounceMs = 700,
}: UseDraftManagerOptions) {
  const isOnline = useOnlineStatus();
  const [availableDraft, setAvailableDraft] = useState<StudySessionDraft | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<StudySessionDraft | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isDiscarding, setIsDiscarding] = useState<boolean>(false);

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMountRef = useRef<boolean>(true);
  const isRestoringRef = useRef<boolean>(false);
  const isSyncingRef = useRef<boolean>(false);

  // Check for existing uncompleted draft and pending submissions on mount / user change
  useEffect(() => {
    let isCancelled = false;

    async function checkExistingState() {
      if (!userId || !isIndexedDBAvailable()) {
        setAvailableDraft(null);
        setPendingSubmission(null);
        return;
      }

      try {
        const [latestRawDraft, latestPending] = await Promise.all([
          getLatestDraft(userId),
          getLatestPendingSubmission(userId),
        ]);

        if (!isCancelled) {
          // If there is an existing pending submission, load it
          if (latestPending) {
            setPendingSubmission(latestPending);
          } else {
            setPendingSubmission(null);
          }

          // Available raw draft for unfinished draft banner
          if (latestRawDraft && latestRawDraft.id !== activeDraftId) {
            setAvailableDraft(latestRawDraft);
          } else {
            setAvailableDraft(null);
          }
        }
      } catch (err) {
        console.warn('[QTracker Drafts] Failed to check existing drafts:', err);
      }
    }

    void checkExistingState();

    return () => {
      isCancelled = true;
    };
  }, [userId, activeDraftId]);

  // Determine if current form contains meaningful student input worth autosaving
  const hasMeaningfulContent = useCallback(() => {
    const {
      subjectId,
      notes,
      targetQuestions,
      correctQuestions,
      wrongQuestions,
      skippedQuestions,
      durationMinutes,
    } = formValues;

    return Boolean(
      activeDraftId ||
        notes.trim().length > 0 ||
        targetQuestions !== '' ||
        correctQuestions !== '' ||
        wrongQuestions !== '' ||
        skippedQuestions !== '' ||
        (durationMinutes !== '' && durationMinutes !== 60) ||
        (subjectId && subjectId.trim().length > 0 && notes.trim().length > 0)
    );
  }, [formValues, activeDraftId]);

  // Perform local draft persistence (autosave or explicit "Save Draft")
  const performSave = useCallback(
    async (overrideFormValues?: FormValues): Promise<StudySessionDraft | null> => {
      if (!userId || !isIndexedDBAvailable()) return null;

      const current = overrideFormValues || formValues;

      // Don't save empty defaults unless an active draft was already created
      if (!activeDraftId && !hasMeaningfulContent()) {
        return null;
      }

      setIsSavingDraft(true);

      try {
        const saved = await saveDraft(
          {
            id: activeDraftId || undefined,
            studyDate: current.studyDate,
            subjectId: current.subjectId,
            examId: current.examId,
            durationMinutes: Number(current.durationMinutes) || 60,
            targetQuestions:
              typeof current.targetQuestions === 'number' ? current.targetQuestions : null,
            correctQuestions:
              typeof current.correctQuestions === 'number' ? current.correctQuestions : null,
            wrongQuestions:
              typeof current.wrongQuestions === 'number' ? current.wrongQuestions : null,
            skippedQuestions:
              typeof current.skippedQuestions === 'number' ? current.skippedQuestions : null,
            notes: current.notes,
            status: 'draft',
          },
          userId
        );

        setActiveDraftId(saved.id);
        setLastSavedAt(saved.updatedAt);
        // If the saved draft was the available draft in the banner, dismiss the banner
        if (availableDraft?.id === saved.id) {
          setAvailableDraft(null);
        }

        return saved;
      } catch (err) {
        console.error('[QTracker Drafts] Autosave failed:', err);
        return null;
      } finally {
        setIsSavingDraft(false);
      }
    },
    [userId, formValues, activeDraftId, hasMeaningfulContent, availableDraft]
  );

  // Debounced autosave effect
  useEffect(() => {
    // Skip on initial mount
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    // Skip if in the middle of restoring a draft
    if (isRestoringRef.current) {
      isRestoringRef.current = false;
      return;
    }

    if (!userId || !hasMeaningfulContent()) {
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      void performSave();
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [formValues, userId, debounceMs, hasMeaningfulContent, performSave]);

  // Explicit session submission: transitions local record to pending_submission,
  // assigns stable idempotency ID, and synchronizes to Supabase when connected.
  const submitSession = useCallback(
    async (
      overrideFormValues?: FormValues
    ): Promise<{
      success: boolean;
      session?: StudySession;
      error?: string;
      isOffline?: boolean;
    }> => {
      if (!userId || !isIndexedDBAvailable()) {
        return { success: false, error: 'Authentication required. Please sign in.' };
      }

      // Security check (Step 9): Verify current authenticated Supabase user matches userId
      const authenticatedUserId = await getAuthenticatedUserId(userId);
      if (!authenticatedUserId || authenticatedUserId !== userId) {
        return {
          success: false,
          error:
            'User boundary violation: Cannot synchronize session belonging to another user account.',
        };
      }

      const current = overrideFormValues || formValues;

      // 1. Determine or preserve stable client_submission_id
      let currentClientSubmissionId: string;
      let existingDraft: StudySessionDraft | null = null;

      if (activeDraftId) {
        try {
          existingDraft = await getDraft(activeDraftId, userId);
        } catch {
          // Non-fatal
        }
      }

      if (existingDraft?.clientSubmissionId) {
        currentClientSubmissionId = existingDraft.clientSubmissionId;
      } else {
        currentClientSubmissionId = generateClientSubmissionId(userId);
      }

      // 2. Persist locally as pending_submission FIRST (Failure Safety principle: Step 15)
      let localPending: StudySessionDraft;
      try {
        localPending = await saveDraft(
          {
            id: activeDraftId || undefined,
            studyDate: current.studyDate,
            subjectId: current.subjectId,
            examId: current.examId,
            durationMinutes: Number(current.durationMinutes) || 60,
            targetQuestions:
              typeof current.targetQuestions === 'number' ? current.targetQuestions : null,
            correctQuestions:
              typeof current.correctQuestions === 'number' ? current.correctQuestions : null,
            wrongQuestions:
              typeof current.wrongQuestions === 'number' ? current.wrongQuestions : null,
            skippedQuestions:
              typeof current.skippedQuestions === 'number' ? current.skippedQuestions : null,
            notes: current.notes,
            status: 'pending_submission',
            clientSubmissionId: currentClientSubmissionId,
          },
          userId
        );

        setActiveDraftId(localPending.id);
        setPendingSubmission(localPending);
        setLastSavedAt(localPending.updatedAt);
        if (availableDraft?.id === localPending.id) {
          setAvailableDraft(null);
        }
      } catch (err) {
        return {
          success: false,
          error: `Failed to save local pending submission: ${err instanceof Error ? err.message : String(err)}`,
        };
      }

      // 3. Network check: If offline, preserve safely in IndexedDB and notify
      if (!isOnline) {
        return {
          success: false,
          isOffline: true,
          error: 'Offline — session will remain safely stored on this device',
        };
      }

      // 4. Server call with stable idempotency identifier
      setIsSyncing(true);
      isSyncingRef.current = true;

      try {
        const result = await createStudySession(
          {
            subjectId: current.subjectId,
            examId: current.examId,
            studyDate: current.studyDate,
            durationMinutes: Number(current.durationMinutes) || 60,
            targetQuestions:
              typeof current.targetQuestions === 'number' ? current.targetQuestions : null,
            correctQuestions:
              typeof current.correctQuestions === 'number' ? current.correctQuestions : null,
            wrongQuestions:
              typeof current.wrongQuestions === 'number' ? current.wrongQuestions : null,
            skippedQuestions:
              typeof current.skippedQuestions === 'number' ? current.skippedQuestions : null,
            notes: current.notes.trim() || null,
            clientSubmissionId: currentClientSubmissionId,
          },
          userId
        );

        if (result.error) {
          // Failure safety: Local pending submission remains in IndexedDB!
          return {
            success: false,
            error: result.error,
          };
        }

        if (result.data) {
          // Confirmed server persistence: Safely delete local pending record
          await deleteDraft(localPending.id, userId);
          setActiveDraftId(null);
          setPendingSubmission(null);
          setLastSavedAt(null);

          return {
            success: true,
            session: result.data,
          };
        }

        return {
          success: false,
          error: 'Unexpected server response.',
        };
      } catch (err) {
        // Unexpected network exception: Local pending record is preserved
        return {
          success: false,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        setIsSyncing(false);
        isSyncingRef.current = false;
      }
    },
    [userId, formValues, activeDraftId, isOnline, availableDraft]
  );

  // Retries a pending local submission with its existing stable clientSubmissionId
  const retryPendingSubmission = useCallback(
    async (
      targetPending?: StudySessionDraft | null
    ): Promise<{
      success: boolean;
      session?: StudySession;
      error?: string;
      isOffline?: boolean;
    }> => {
      const pendingToSync = targetPending || pendingSubmission;
      if (!pendingToSync || !userId) {
        return { success: false, error: 'No pending submission available.' };
      }

      // Security check (Step 9): Re-verify authenticated user matches pending submission's userId
      const authenticatedUserId = await getAuthenticatedUserId(userId);
      if (!authenticatedUserId || authenticatedUserId !== pendingToSync.userId) {
        return {
          success: false,
          error:
            'User boundary violation: Cannot synchronize session belonging to another user account.',
        };
      }

      if (!isOnline) {
        return {
          success: false,
          isOffline: true,
          error: 'Offline — session will remain safely stored on this device',
        };
      }

      setIsSyncing(true);
      isSyncingRef.current = true;

      try {
        const result = await createStudySession(
          {
            subjectId: pendingToSync.subjectId,
            examId: pendingToSync.examId,
            studyDate: pendingToSync.studyDate,
            durationMinutes: pendingToSync.durationMinutes,
            targetQuestions: pendingToSync.targetQuestions,
            correctQuestions: pendingToSync.correctQuestions,
            wrongQuestions: pendingToSync.wrongQuestions,
            skippedQuestions: pendingToSync.skippedQuestions,
            notes: pendingToSync.notes.trim() || null,
            clientSubmissionId: pendingToSync.clientSubmissionId,
          },
          userId
        );

        if (result.error) {
          return { success: false, error: result.error };
        }

        if (result.data) {
          // Confirmed server persistence: Delete local record
          await deleteDraft(pendingToSync.id, userId);
          if (activeDraftId === pendingToSync.id) {
            setActiveDraftId(null);
          }
          setPendingSubmission(null);
          setLastSavedAt(null);
          return { success: true, session: result.data };
        }

        return { success: false, error: 'Unexpected server response.' };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        setIsSyncing(false);
        isSyncingRef.current = false;
      }
    },
    [pendingSubmission, userId, isOnline, activeDraftId]
  );

  // Auto-sync effect when network reconnects (controlled application-level retry)
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    const wasOffline = !prevOnlineRef.current;
    const isNowOnline = isOnline;
    prevOnlineRef.current = isOnline;

    if (wasOffline && isNowOnline && pendingSubmission && userId && !isSyncingRef.current) {
      if (pendingSubmission.userId === userId) {
        void retryPendingSubmission(pendingSubmission);
      }
    }
  }, [isOnline, pendingSubmission, userId, retryPendingSubmission]);

  // Action: Resume available draft
  const resumeAvailableDraft = useCallback(() => {
    if (!availableDraft) return;

    isRestoringRef.current = true;
    setActiveDraftId(availableDraft.id);
    setLastSavedAt(availableDraft.updatedAt);
    onRestoreDraft(availableDraft);
    setAvailableDraft(null);
  }, [availableDraft, onRestoreDraft]);

  // Action: Discard available draft
  const discardAvailableDraft = useCallback(async () => {
    if (!availableDraft || !userId) return;

    setIsDiscarding(true);
    try {
      await deleteDraft(availableDraft.id, userId);
      if (activeDraftId === availableDraft.id) {
        setActiveDraftId(null);
        setLastSavedAt(null);
      }
      setAvailableDraft(null);
    } catch (err) {
      console.warn('[QTracker Drafts] Discard draft failed:', err);
    } finally {
      setIsDiscarding(false);
    }
  }, [availableDraft, userId, activeDraftId]);

  // Action: Resume pending submission into form fields
  const resumePendingSubmission = useCallback(() => {
    if (!pendingSubmission) return;

    isRestoringRef.current = true;
    setActiveDraftId(pendingSubmission.id);
    setLastSavedAt(pendingSubmission.updatedAt);
    onRestoreDraft(pendingSubmission);
  }, [pendingSubmission, onRestoreDraft]);

  // Action: Discard pending submission
  const discardPendingSubmission = useCallback(async () => {
    if (!pendingSubmission || !userId) return;

    setIsDiscarding(true);
    try {
      await deleteDraft(pendingSubmission.id, userId);
      if (activeDraftId === pendingSubmission.id) {
        setActiveDraftId(null);
        setLastSavedAt(null);
      }
      setPendingSubmission(null);
    } catch (err) {
      console.warn('[QTracker Drafts] Discard pending submission failed:', err);
    } finally {
      setIsDiscarding(false);
    }
  }, [pendingSubmission, userId, activeDraftId]);

  // Action: Clear draft after successful server submission
  const clearActiveDraft = useCallback(async () => {
    if (!userId || !activeDraftId) return;

    const draftIdToDelete = activeDraftId;
    setActiveDraftId(null);
    setLastSavedAt(null);

    try {
      await deleteDraft(draftIdToDelete, userId);
    } catch (err) {
      console.warn('[QTracker Drafts] Failed to clear draft after submission:', err);
    }
  }, [userId, activeDraftId]);

  return {
    isOnline,
    availableDraft,
    pendingSubmission,
    activeDraftId,
    isSavingDraft,
    isSyncing,
    lastSavedAt,
    isDiscarding,
    saveDraftNow: performSave,
    submitSession,
    retryPendingSubmission,
    resumeAvailableDraft,
    discardAvailableDraft,
    resumePendingSubmission,
    discardPendingSubmission,
    clearActiveDraft,
  };
}
