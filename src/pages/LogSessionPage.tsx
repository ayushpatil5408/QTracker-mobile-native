import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Input,
  Select,
  Textarea,
  Button,
  Badge,
} from '@/components/ui';
import { computeMetrics } from '@/lib/metrics';
import { formatPercentage, formatDuration } from '@/lib/formatters';
import { ROUTES } from '@/lib/constants';
import {
  listSubjects,
  createSubject,
  listExams,
  createExam,
  createStudySession,
  evaluateAndNotifyLocalAlerts,
} from '@/services';
import { useAuth } from '@/context/AuthContext';
import { useDraftManager } from '@/hooks/useDraftManager';
import { triggerSuccessHaptic } from '@/lib/haptics';
import { DraftRecoveryBanner } from '@/components/sessions/DraftRecoveryBanner';
import { DraftStatusIndicator } from '@/components/sessions/DraftStatusIndicator';
import {
  ACTIVITY_PURPOSES,
  getPurposeOption,
} from '@/components/sessions/activityPurposeOptions';
import {
  MAX_ACTIVITY_BLOCKS,
  MAX_CUSTOM_LABEL_LENGTH,
  getMcqBlockMinutes,
  hasAnyQuestionCounts,
  hasMcqBlock,
  legacyToBlocks,
  normalizeActivityBlocks,
  sumBlockMinutes,
  syncLegacyActivityFromBlocks,
  validateActivityBlocks,
} from '@/lib/activityBlocks';
import { generateUuid } from '@/lib/uuid';
import type {
  ActivityBlock,
  ActivityPurpose,
  Subject,
  Exam,
  StudySessionDraft,
} from '@/types';
import {
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Sparkles,
  BookOpen,
  Clock,
  Target,
  Calendar,
  Plus,
  ArrowRight,
  Save,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const createDefaultBlock = (minutes = 60): ActivityBlock => ({
  id: generateUuid(),
  purpose: 'mcq',
  minutes,
});

export const LogSessionPage: React.FC = () => {
  const { user } = useAuth();

  // Database Entities
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoadingLists, setIsLoadingLists] = useState<boolean>(true);

  // Quick inline creation state
  const [isAddingSubject, setIsAddingSubject] = useState<boolean>(false);
  const [newSubjectName, setNewSubjectName] = useState<string>('');
  const [isAddingExam, setIsAddingExam] = useState<boolean>(false);
  const [newExamName, setNewExamName] = useState<string>('');

  // Form State
  const [studyDate, setStudyDate] = useState<string>(
    () => new Date().toISOString().split('T')[0] ?? ''
  );
  const [subject, setSubject] = useState<string>('');
  const [exam, setExam] = useState<string>('none');
  const [activityBlocks, setActivityBlocks] = useState<ActivityBlock[]>(() => [
    createDefaultBlock(60),
  ]);
  const [targetQuestions, setTargetQuestions] = useState<number | ''>('');
  const [correctQuestions, setCorrectQuestions] = useState<number | ''>('');
  const [wrongQuestions, setWrongQuestions] = useState<number | ''>('');
  const [skippedQuestions, setSkippedQuestions] = useState<number | ''>('');
  const [notes, setNotes] = useState<string>('');

  // Submission feedback
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavedFeedback, setIsSavedFeedback] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalMinutes = useMemo(
    () => sumBlockMinutes(activityBlocks),
    [activityBlocks]
  );
  const mcqMinutes = useMemo(
    () => getMcqBlockMinutes(activityBlocks),
    [activityBlocks]
  );
  const hasMcq = useMemo(
    () => hasMcqBlock(activityBlocks),
    [activityBlocks]
  );

  // Draft Restoration Callback
  const handleRestoreDraft = useCallback((draft: StudySessionDraft) => {
    setStudyDate(draft.studyDate);
    setSubject(draft.subjectId);
    setExam(draft.examId ?? 'none');
    if (draft.activityBlocks && draft.activityBlocks.length > 0) {
      setActivityBlocks(draft.activityBlocks);
    } else {
      setActivityBlocks(
        legacyToBlocks({
          durationMinutes: draft.durationMinutes || 60,
          activityType: draft.activityType,
          activityLabel: draft.activityLabel,
          hasQuestionCounts: hasAnyQuestionCounts(draft),
        })
      );
    }
    setTargetQuestions(draft.targetQuestions ?? '');
    setCorrectQuestions(draft.correctQuestions ?? '');
    setWrongQuestions(draft.wrongQuestions ?? '');
    setSkippedQuestions(draft.skippedQuestions ?? '');
    setNotes(draft.notes);
    setErrorMessage(null);
    setIsSavedFeedback(false);
  }, []);

  // Draft Manager Hook
  const {
    availableDraft,
    activeDraftId,
    isSavingDraft,
    lastSavedAt,
    isDiscarding,
    saveDraftNow,
    resumeAvailableDraft,
    discardAvailableDraft,
    clearActiveDraft,
  } = useDraftManager({
    userId: user?.id,
    formValues: {
      studyDate,
      subjectId: subject,
      examId: exam === 'none' ? null : exam,
      activityBlocks,
      durationMinutes: totalMinutes,
      targetQuestions,
      correctQuestions,
      wrongQuestions,
      skippedQuestions,
      notes,
    },
    onRestoreDraft: handleRestoreDraft,
  });

  const availableDraftSubjectName = useMemo(() => {
    if (!availableDraft?.subjectId) return undefined;
    return subjects.find((s) => s.id === availableDraft.subjectId)?.name;
  }, [availableDraft, subjects]);

  const loadEntities = useCallback(async () => {
    setIsLoadingLists(true);
    try {
      const [subjectsRes, examsRes] = await Promise.all([
        listSubjects({ status: 'active' }),
        listExams({ status: 'active' }),
      ]);

      if (subjectsRes.data) {
        setSubjects(subjectsRes.data);
        const firstSubject = subjectsRes.data[0];
        if (firstSubject && !subject) {
          setSubject(firstSubject.id);
        }
      } else if (
        subjectsRes.error &&
        (subjectsRes.error.includes('Database tables') ||
          subjectsRes.error.includes('schema cache'))
      ) {
        setErrorMessage(subjectsRes.error);
      }
      if (examsRes.data) {
        setExams(examsRes.data);
      }
    } finally {
      setIsLoadingLists(false);
    }
  }, [subject]);

  useEffect(() => {
    loadEntities();
  }, [loadEntities]);

  // Live calculation using pure metrics engine from src/lib/metrics.ts (MCQ-only)
  const liveMetrics = useMemo(() => {
    if (!hasMcq) {
      return {
        attempted: 0,
        questionOutcomeTotal: 0,
        accuracy: null,
        attemptRate: null,
        targetCompletion: null,
        correctRate: null,
        wrongRate: null,
        skipRate: null,
        questionsPerHour: null,
        correctQuestionsPerHour: null,
      };
    }
    return computeMetrics({
      correct: typeof correctQuestions === 'number' ? correctQuestions : 0,
      wrong: typeof wrongQuestions === 'number' ? wrongQuestions : 0,
      skipped: typeof skippedQuestions === 'number' ? skippedQuestions : 0,
      target: typeof targetQuestions === 'number' ? targetQuestions : null,
      durationMinutes: mcqMinutes,
    });
  }, [
    hasMcq,
    correctQuestions,
    wrongQuestions,
    skippedQuestions,
    targetQuestions,
    mcqMinutes,
  ]);

  // Segmented preview bar items grouped by purpose
  const previewSegments = useMemo(() => {
    if (totalMinutes <= 0) return [];
    const totals = new Map<ActivityPurpose, number>();
    for (const b of activityBlocks) {
      const mins = Math.max(0, Math.round(b.minutes));
      if (mins > 0) {
        totals.set(b.purpose, (totals.get(b.purpose) ?? 0) + mins);
      }
    }
    return ACTIVITY_PURPOSES.filter((p) => (totals.get(p.id) ?? 0) > 0).map((p) => {
      const mins = totals.get(p.id)!;
      return {
        ...p,
        minutes: mins,
        percent: Math.round((mins / totalMinutes) * 100),
      };
    });
  }, [activityBlocks, totalMinutes]);

  const updateBlock = (
    id: string,
    patch: Partial<Pick<ActivityBlock, 'purpose' | 'minutes' | 'customLabel'>>
  ) => {
    setActivityBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== id) return block;
        const nextPurpose = patch.purpose ?? block.purpose;
        return {
          ...block,
          ...patch,
          purpose: nextPurpose,
          customLabel:
            nextPurpose === 'custom'
              ? (patch.customLabel ?? block.customLabel ?? '')
              : undefined,
        };
      })
    );
  };

  const adjustBlockMinutes = (id: string, delta: number) => {
    setActivityBlocks((prev) =>
      prev.map((block) => {
        if (block.id !== id) return block;
        const next = Math.max(1, Math.min(1440, Math.round(block.minutes) + delta));
        return { ...block, minutes: next };
      })
    );
  };

  const handleAddBlock = () => {
    if (activityBlocks.length >= MAX_ACTIVITY_BLOCKS) return;
    setActivityBlocks((prev) => [
      ...prev,
      { id: generateUuid(), purpose: 'video', minutes: 30 },
    ]);
  };

  const handleRemoveBlock = (id: string) => {
    if (activityBlocks.length <= 1) return;
    setActivityBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleReset = async () => {
    if (activeDraftId) {
      await discardAvailableDraft();
    }
    setActivityBlocks([createDefaultBlock(60)]);
    setTargetQuestions('');
    setCorrectQuestions('');
    setWrongQuestions('');
    setSkippedQuestions('');
    setNotes('');
    setIsSavedFeedback(false);
    setErrorMessage(null);
  };

  const handleManualSaveDraft = async () => {
    if (!subject) {
      setErrorMessage('Please select a subject to save a draft.');
      return;
    }
    const saved = await saveDraftNow();
    if (saved) {
      setErrorMessage(null);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    const res = await createSubject({ name: newSubjectName.trim() });
    if (res.error) {
      setErrorMessage(res.error);
      return;
    }
    if (res.data) {
      setSubjects((prev) => [...prev, res.data!]);
      setSubject(res.data.id);
      setNewSubjectName('');
      setIsAddingSubject(false);
      setErrorMessage(null);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamName.trim()) return;
    const res = await createExam({ name: newExamName.trim() });
    if (res.error) {
      setErrorMessage(res.error);
      return;
    }
    if (res.data) {
      setExams((prev) => [...prev, res.data!]);
      setExam(res.data.id);
      setNewExamName('');
      setIsAddingExam(false);
      setErrorMessage(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSavedFeedback(false);

    if (!user?.id) {
      setErrorMessage('You must be signed in to save study sessions.');
      return;
    }

    if (!subject) {
      setErrorMessage('Please select or create a subject before saving.');
      return;
    }

    const questionCounts = hasMcq
      ? {
          targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
          correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
          wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
          skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
        }
      : {
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
        };

    const normalizedBlocks = normalizeActivityBlocks(activityBlocks);
    const blockError = validateActivityBlocks(normalizedBlocks, questionCounts);
    if (blockError) {
      setErrorMessage(blockError);
      return;
    }

    const synced = syncLegacyActivityFromBlocks(normalizedBlocks);
    const durationSum = sumBlockMinutes(normalizedBlocks);

    setIsSubmitting(true);

    try {
      const result = await createStudySession({
        subjectId: subject,
        examId: exam === 'none' ? null : exam,
        activityType: synced.activityType,
        activityLabel: synced.activityLabel,
        activityBlocks: normalizedBlocks,
        studyDate,
        durationMinutes: durationSum,
        targetQuestions: questionCounts.targetQuestions,
        correctQuestions: questionCounts.correctQuestions,
        wrongQuestions: questionCounts.wrongQuestions,
        skippedQuestions: questionCounts.skippedQuestions,
        notes: notes.trim() || null,
      });

      if (result.error) {
        setErrorMessage(`${result.error}. Your draft is safely preserved on this device.`);
        return;
      }

      setIsSavedFeedback(true);
      void triggerSuccessHaptic();
      await clearActiveDraft();
      setActivityBlocks([createDefaultBlock(60)]);
      setTargetQuestions('');
      setCorrectQuestions('');
      setWrongQuestions('');
      setSkippedQuestions('');
      setNotes('');

      void evaluateAndNotifyLocalAlerts();
    } catch {
      setErrorMessage(
        'An unexpected error occurred while saving. Your draft has been preserved locally.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const subjectOptions = useMemo(() => {
    if (subjects.length === 0) {
      return [{ value: '', label: 'No subjects created yet' }];
    }
    return subjects.map((s) => ({ value: s.id, label: s.name }));
  }, [subjects]);

  const examOptions = useMemo(() => {
    const list = [{ value: 'none', label: 'No Exam (General Academic Work)' }];
    exams.forEach((ex) => {
      list.push({ value: ex.id, label: ex.name });
    });
    return list;
  }, [exams]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <header className="pb-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="label-micro text-ink-muted-aa">Academic Data Entry</span>
            <span className="text-ink-muted-aa">/</span>
            <span className="text-xs font-mono text-ink-muted-aa">Local SQLite Storage</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Log Study Session
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted-aa leading-relaxed">
            Record your real academic effort across MCQ practice, video lectures,
            note making, and revision. Question outcomes power accuracy and velocity.
          </p>
        </div>
        <div className="shrink-0 self-start sm:self-center">
          <DraftStatusIndicator
            isOnline={true}
            isSaving={isSavingDraft}
            isSyncing={isSubmitting}
            hasPendingSubmission={false}
            lastSavedAt={lastSavedAt}
            hasActiveDraft={Boolean(activeDraftId)}
          />
        </div>
      </header>

      {/* Draft Recovery Banner */}
      {availableDraft && (
        <DraftRecoveryBanner
          draft={availableDraft}
          subjectName={availableDraftSubjectName}
          onResume={resumeAvailableDraft}
          onDiscard={() => void discardAvailableDraft()}
          isDiscarding={isDiscarding}
        />
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded-card bg-signal/15 border border-signal/35 text-signal-text text-xs sm:text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <span className="font-semibold block">Failed to Save Session</span>
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      {/* Confirmation Banner */}
      {isSavedFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-card bg-data-correct/15 border border-data-correct/35 text-data-correct text-xs sm:text-sm flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">
                Session Successfully Saved to Database
              </span>
              <span className="text-ink-secondary text-xs">
                Your multi-purpose study record has been saved locally.
              </span>
            </div>
          </div>
          <Link
            to={ROUTES.HISTORY}
            className="shrink-0 flex items-center gap-1 font-semibold hover:underline text-xs bg-surface-2 border border-line px-3 py-1.5 rounded-pill text-ink"
          >
            <span>View in History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form (2 Cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Required Parameters Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-ink" />
                  <CardTitle>Required Information</CardTitle>
                </div>
                <Badge variant="primary" size="sm">
                  Total · {formatDuration(totalMinutes)}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    type="date"
                    label="Study Date *"
                    value={studyDate}
                    onChange={(e) => setStudyDate(e.target.value)}
                    leftAddon={<Calendar className="w-4 h-4" />}
                    required
                  />

                  {/* Subject Selector & Quick Add */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="sr-only">Subject actions</span>
                      <button
                        type="button"
                        onClick={() => setIsAddingSubject(!isAddingSubject)}
                        className="ml-auto text-xs text-ink-secondary hover:text-ink hover:underline flex items-center gap-1 font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isAddingSubject ? 'Cancel' : 'New Subject'}
                      </button>
                    </div>
                    <Select
                      label="Subject *"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      options={subjectOptions}
                      disabled={isLoadingLists && subjects.length === 0}
                    />
                  </div>
                </div>

                {isAddingSubject && (
                  <div className="p-3 rounded-control bg-surface-2 border border-line-strong flex gap-2 items-center">
                    <Input
                      placeholder="Subject name (e.g. Pathology, Physics)"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      className="text-xs py-1.5"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={handleCreateSubject}
                      disabled={!newSubjectName.trim()}
                    >
                      Add
                    </Button>
                  </div>
                )}

                {/* Activity Blocks */}
                <div className="space-y-3 pt-2 border-t border-line">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="label-micro text-ink-muted-aa block">
                        Activity Blocks ({activityBlocks.length}/{MAX_ACTIVITY_BLOCKS})
                      </span>
                      <p className="text-[11px] text-ink-muted-aa mt-0.5">
                        Log one or combine multiple study purposes in this session.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleAddBlock}
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      disabled={activityBlocks.length >= MAX_ACTIVITY_BLOCKS}
                    >
                      + Add Activity Block
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {activityBlocks.map((block, index) => {
                      const durationInputId = `block-minutes-${index}`;
                      return (
                        <div
                          key={block.id}
                          className="p-3.5 rounded-control bg-surface-2/60 border border-line space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="label-micro text-ink-muted-aa">
                              Block {index + 1}
                            </span>
                            {activityBlocks.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(block.id)}
                                aria-label={`Remove activity block ${index + 1}`}
                                className="inline-flex items-center gap-1 text-xs text-signal-text hover:underline px-2 py-1 min-h-[32px] press"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>

                          {/* Purpose Chips */}
                          <div className="flex flex-wrap gap-2">
                            {ACTIVITY_PURPOSES.map((purposeOpt) => {
                              const active = block.purpose === purposeOpt.id;
                              return (
                                <button
                                  key={purposeOpt.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateBlock(block.id, { purpose: purposeOpt.id })
                                  }
                                  className={cn(
                                    'min-h-[40px] px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors inline-flex items-center gap-1.5 press',
                                    active
                                      ? 'bg-surface-hover text-ink border-line-strong font-semibold'
                                      : 'bg-surface-1 text-ink-muted-aa border-line hover:text-ink hover:border-line-strong'
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: purposeOpt.cssVar }}
                                  />
                                  <span>{purposeOpt.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Custom Label Input */}
                          {block.purpose === 'custom' && (
                            <Input
                              label="Custom label *"
                              placeholder="Specify purpose (e.g. Flashcards, Lab prep)"
                              maxLength={MAX_CUSTOM_LABEL_LENGTH}
                              value={block.customLabel ?? ''}
                              onChange={(e) =>
                                updateBlock(block.id, { customLabel: e.target.value })
                              }
                            />
                          )}

                          {/* Duration Input + Steppers */}
                          <div className="space-y-1.5">
                            <label
                              htmlFor={durationInputId}
                              className="block label-micro text-ink-muted-aa"
                            >
                              {index === 0 ? 'Duration (Minutes) *' : 'Block Duration (Minutes) *'}
                            </label>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => adjustBlockMinutes(block.id, -15)}
                                className="min-w-[44px] min-h-[44px] px-2.5 rounded-control bg-surface-1 border border-line text-xs font-mono text-ink-secondary hover:text-ink hover:border-line-strong press"
                              >
                                -15
                              </button>
                              <button
                                type="button"
                                onClick={() => adjustBlockMinutes(block.id, -5)}
                                className="min-w-[44px] min-h-[44px] px-2.5 rounded-control bg-surface-1 border border-line text-xs font-mono text-ink-secondary hover:text-ink hover:border-line-strong press"
                              >
                                -5
                              </button>
                              <input
                                id={durationInputId}
                                type="number"
                                inputMode="numeric"
                                min={1}
                                max={1440}
                                value={block.minutes || ''}
                                onChange={(e) =>
                                  updateBlock(block.id, {
                                    minutes: e.target.value ? Number(e.target.value) : 0,
                                  })
                                }
                                placeholder="60"
                                required={index === 0}
                                className="w-24 min-h-[44px] bg-surface-1 border border-line rounded-control px-3 py-2 text-center font-mono text-base sm:text-sm pointer-coarse:text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                              />
                              <button
                                type="button"
                                onClick={() => adjustBlockMinutes(block.id, 5)}
                                className="min-w-[44px] min-h-[44px] px-2.5 rounded-control bg-surface-1 border border-line text-xs font-mono text-ink-secondary hover:text-ink hover:border-line-strong press"
                              >
                                +5
                              </button>
                              <button
                                type="button"
                                onClick={() => adjustBlockMinutes(block.id, 15)}
                                className="min-w-[44px] min-h-[44px] px-2.5 rounded-control bg-surface-1 border border-line text-xs font-mono text-ink-secondary hover:text-ink hover:border-line-strong press"
                              >
                                +15
                              </button>
                              <span className="ml-auto font-mono text-xs text-ink-muted-aa">
                                {formatDuration(block.minutes || 0)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Optional Parameters Section */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-ink" />
                  <CardTitle>Optional Context &amp; Question Outcomes</CardTitle>
                </div>
                <Badge variant="outline" size="sm">
                  MCQ ONLY · OPTIONAL
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Exam Association */}
                <div className="p-3.5 rounded-control bg-surface-2/60 border border-line space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        Exam Association
                      </span>
                      <Badge variant="default" size="sm">
                        Optional
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddingExam(!isAddingExam)}
                      className="text-xs text-ink-secondary hover:text-ink hover:underline flex items-center gap-1 font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isAddingExam ? 'Cancel' : 'New Exam'}
                    </button>
                  </div>

                  {isAddingExam && (
                    <div className="p-3 rounded-control bg-surface-1 border border-line-strong flex gap-2 items-center">
                      <Input
                        placeholder="Exam name (e.g. NEET PG, USMLE)"
                        value={newExamName}
                        onChange={(e) => setNewExamName(e.target.value)}
                        className="text-xs py-1.5"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleCreateExam}
                        disabled={!newExamName.trim()}
                      >
                        Add
                      </Button>
                    </div>
                  )}

                  <Select
                    value={exam}
                    onChange={(e) => setExam(e.target.value)}
                    options={examOptions}
                    disabled={isLoadingLists}
                  />
                  <p className="text-[11px] text-ink-muted-aa">
                    Leaving as &apos;No Exam&apos; records this session as general subject
                    activity without forcing an exam stream.
                  </p>
                </div>

                {/* Question Breakdown (Expanded when MCQ block exists, dimmed/collapsed otherwise) */}
                <div
                  className={cn(
                    'space-y-3 p-3.5 rounded-control border transition-opacity duration-fast',
                    hasMcq
                      ? 'border-line bg-surface-1'
                      : 'border-line-subtle bg-surface-1/40 opacity-50'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="label-micro text-ink-muted-aa block">
                      Question Solving Outcomes
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted-aa uppercase">
                      {hasMcq ? `MCQ · ${formatDuration(mcqMinutes)}` : 'No MCQ block'}
                    </span>
                  </div>

                  {!hasMcq ? (
                    <p className="text-xs text-ink-muted-aa">
                      Add an MCQ Practice block above to record question outcomes.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          label="Question Target"
                          value={targetQuestions}
                          onChange={(e) =>
                            setTargetQuestions(
                              e.target.value ? Number(e.target.value) : ''
                            )
                          }
                          placeholder="e.g. 100"
                        />
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          label="Correct Answers"
                          value={correctQuestions}
                          onChange={(e) =>
                            setCorrectQuestions(
                              e.target.value ? Number(e.target.value) : ''
                            )
                          }
                          placeholder="e.g. 72"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          label="Wrong Answers"
                          value={wrongQuestions}
                          onChange={(e) =>
                            setWrongQuestions(
                              e.target.value ? Number(e.target.value) : ''
                            )
                          }
                          placeholder="e.g. 18"
                        />
                        <Input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          label="Skipped Questions"
                          value={skippedQuestions}
                          onChange={(e) =>
                            setSkippedQuestions(
                              e.target.value ? Number(e.target.value) : ''
                            )
                          }
                          placeholder="e.g. 10"
                          helperText="Tracked separately; not counted as attempts"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Session Notes */}
                <Textarea
                  label="Session Notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key concepts reviewed, formulas practiced, or high-yield difficulty observations..."
                  rows={3}
                />
              </CardContent>
              <CardFooter className="flex items-center justify-between gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  disabled={isSubmitting}
                >
                  Reset Form
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleManualSaveDraft()}
                    leftIcon={<Save className="w-3.5 h-3.5" />}
                    isLoading={isSavingDraft}
                    disabled={isSubmitting || !subject}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="font-semibold"
                    isLoading={isSubmitting}
                    disabled={isSubmitting || subjects.length === 0}
                  >
                    Save Study Session
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </div>

          {/* Right Column: Live Calculation Preview */}
          <div className="space-y-4">
            <Card className="sticky top-20">
              <CardHeader className="bg-surface-2/60 border-b border-line">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-ink" />
                  <CardTitle className="text-base font-bold text-ink tracking-tight">
                    Session Preview
                  </CardTitle>
                </div>
                <Badge variant="primary" size="sm" className="font-mono">
                  Live Engine
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3.5 p-5">
                {/* Total Time + Segmented Per-Purpose Bar */}
                <div className="p-4 rounded-control bg-surface-2 border border-line space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="label-micro text-ink-muted-aa">Total Study Time</span>
                    <span className="font-dot text-2xl text-ink num">
                      {formatDuration(totalMinutes)}
                    </span>
                  </div>
                  {previewSegments.length > 0 && (
                    <>
                      <div className="h-2 w-full rounded-pill bg-canvas overflow-hidden flex gap-0.5">
                        {previewSegments.map((seg) => (
                          <div
                            key={seg.id}
                            style={{
                              width: `${seg.percent}%`,
                              backgroundColor: seg.cssVar,
                            }}
                            className="h-full"
                            title={`${seg.label}: ${formatDuration(seg.minutes)}`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {previewSegments.map((seg) => {
                          const opt = getPurposeOption(seg.id);
                          return (
                            <span
                              key={seg.id}
                              className="inline-flex items-center gap-1 text-[10px] font-mono text-ink-secondary"
                            >
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: opt.cssVar }}
                              />
                              <span>
                                {opt.shortLabel} · {seg.minutes}m
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div className="p-4 rounded-control bg-surface-2 border border-line space-y-1">
                  <span className="label-micro text-ink-muted-aa block">
                    Attempted Questions
                  </span>
                  <div className="font-dot text-3xl text-ink num">
                    {hasMcq ? liveMetrics.attempted : '0'}
                  </div>
                  <span className="text-[11px] text-ink-muted-aa">
                    {hasMcq
                      ? `Correct (${correctQuestions || 0}) + Wrong (${wrongQuestions || 0})`
                      : 'Requires MCQ block'}
                  </span>
                </div>

                <div className="p-4 rounded-control bg-surface-2 border border-line space-y-1">
                  <span className="label-micro text-data-correct block">
                    Accuracy Rate
                  </span>
                  <div className="font-dot text-3xl text-data-correct num">
                    {hasMcq ? formatPercentage(liveMetrics.accuracy) : 'N/A'}
                  </div>
                  <span className="text-[11px] text-ink-muted-aa">
                    Correct / Attempted × 100
                  </span>
                </div>

                <div className="p-4 rounded-control bg-surface-2 border border-line space-y-1">
                  <span className="label-micro text-ink-muted-aa block">
                    Target Completion
                  </span>
                  <div className="font-dot text-3xl text-ink num">
                    {hasMcq ? formatPercentage(liveMetrics.targetCompletion) : 'N/A'}
                  </div>
                  <span className="text-[11px] text-ink-muted-aa">
                    Attempted / Target (Capped at 100%)
                  </span>
                </div>

                <div className="p-4 rounded-control bg-surface-2 border border-line space-y-1">
                  <span className="label-micro text-ink-muted-aa block">
                    Solving Velocity
                  </span>
                  <div className="font-dot text-3xl text-ink num">
                    {hasMcq && liveMetrics.questionsPerHour != null
                      ? `${liveMetrics.questionsPerHour}/hr`
                      : 'N/A'}
                  </div>
                  <span className="text-[11px] text-ink-muted-aa">
                    Attempted / MCQ Hours
                  </span>
                </div>

                <div className="pt-2 text-[11px] text-ink-muted-aa flex items-center gap-1.5 border-t border-line">
                  <BookOpen className="w-3.5 h-3.5 text-ink shrink-0" />
                  <span>Calculations run via canonical QTracker metrics engine.</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
};
