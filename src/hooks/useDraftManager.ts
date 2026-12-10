import { useState, useEffect, useRef, useCallback } from 'react';
import type { StudySessionDraft } from '@/types/draft';
import type { ActivityBlock, StudySession } from '@/types';
import {
  saveDraft,
  getLatestDraft,
  deleteDraft,
} from '@/lib/draftStorage';
import { createStudySession } from '@/services/studySessions';

export interface FormValues {
  studyDate: string;
  subjectId: string;
  examId: string | null;
  activityBlocks?: ActivityBlock[];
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
  const [availableDraft, setAvailableDraft] = useState<StudySessionDraft | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isDiscarding, setIsDiscarding] = useState<boolean>(false);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialMountRef = useRef<boolean>(true);
  const isRestoringRef = useRef<boolean>(false);

  useEffect(() => {
    let isCancelled = false;

    async function checkExistingState() {
      if (!userId) {
        setAvailableDraft(null);
        return;
      }

      try {
        const latestRawDraft = await getLatestDraft(userId);
        if (!isCancelled) {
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

  const performSave = useCallback(
    async (overrideFormValues?: FormValues): Promise<StudySessionDraft | null> => {
      if (!userId) return null;

      const current = overrideFormValues || formValues;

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
            activityBlocks: current.activityBlocks,
            durationMinutes:
              typeof current.durationMinutes === 'number'
                ? current.durationMinutes
                : 0,
            targetQuestions:
              typeof current.targetQuestions === 'number'
                ? current.targetQuestions
                : null,
            correctQuestions:
              typeof current.correctQuestions === 'number'
                ? current.correctQuestions
                : null,
            wrongQuestions:
              typeof current.wrongQuestions === 'number'
                ? current.wrongQuestions
                : null,
            skippedQuestions:
              typeof current.skippedQuestions === 'number'
                ? current.skippedQuestions
                : null,
            notes: current.notes,
          },
          userId
        );

        setActiveDraftId(saved.id);
        setLastSavedAt(saved.updatedAt);

        if (availableDraft?.id === saved.id) {
          setAvailableDraft(null);
        }

        return saved;
      } catch (err) {
        console.warn('[QTracker Drafts] Autosave failed:', err);
        return null;
      } finally {
        setIsSavingDraft(false);
      }
    },
    [userId, formValues, activeDraftId, hasMeaningfulContent, availableDraft]
  );

  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }

    if (isRestoringRef.current) {
      isRestoringRef.current = false;
      return;
    }

    if (!userId) return;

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
  }, [
    userId,
    formValues.studyDate,
    formValues.subjectId,
    formValues.examId,
    formValues.durationMinutes,
    formValues.targetQuestions,
    formValues.correctQuestions,
    formValues.wrongQuestions,
    formValues.skippedQuestions,
    formValues.notes,
    debounceMs,
    performSave,
  ]);

  const submitSession = useCallback(
    async (
      current: FormValues
    ): Promise<{
      success: boolean;
      session?: StudySession;
      error?: string;
    }> => {
      if (!userId) {
        return { success: false, error: 'Profile not initialized.' };
      }

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      const result = await createStudySession({
        subjectId: current.subjectId,
        examId: current.examId,
        studyDate: current.studyDate,
        durationMinutes:
          typeof current.durationMinutes === 'number'
            ? current.durationMinutes
            : 0,
        targetQuestions:
          typeof current.targetQuestions === 'number'
            ? current.targetQuestions
            : null,
        correctQuestions:
          typeof current.correctQuestions === 'number'
            ? current.correctQuestions
            : null,
        wrongQuestions:
          typeof current.wrongQuestions === 'number'
            ? current.wrongQuestions
            : null,
        skippedQuestions:
          typeof current.skippedQuestions === 'number'
            ? current.skippedQuestions
            : null,
        notes: current.notes.trim() || null,
      });

      if (result.error || !result.data) {
        return {
          success: false,
          error: result.error ?? 'Failed to save study session.',
        };
      }

      if (activeDraftId) {
        await deleteDraft(activeDraftId, userId);
        setActiveDraftId(null);
        setLastSavedAt(null);
      }

      return { success: true, session: result.data };
    },
    [userId, activeDraftId]
  );

  const resumeAvailableDraft = useCallback(() => {
    if (!availableDraft) return;
    isRestoringRef.current = true;
    setActiveDraftId(availableDraft.id);
    setLastSavedAt(availableDraft.updatedAt);
    onRestoreDraft(availableDraft);
    setAvailableDraft(null);
  }, [availableDraft, onRestoreDraft]);

  const discardAvailableDraft = useCallback(async () => {
    if (!availableDraft || !userId) return;
    setIsDiscarding(true);
    try {
      await deleteDraft(availableDraft.id, userId);
      setAvailableDraft(null);
    } finally {
      setIsDiscarding(false);
    }
  }, [availableDraft, userId]);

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
    availableDraft,
    activeDraftId,
    isSavingDraft,
    lastSavedAt,
    isDiscarding,
    saveDraftNow: performSave,
    submitSession,
    resumeAvailableDraft,
    discardAvailableDraft,
    clearActiveDraft,
  };
}
