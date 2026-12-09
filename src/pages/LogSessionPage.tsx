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
  STUDY_ACTIVITIES,
  getActivityMeta,
} from '@/lib/activityBreakdown';
import type {
  Subject,
  Exam,
  StudySessionDraft,
  StudyActivityType,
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
} from 'lucide-react';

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
  const [exam, setExam] = useState<string>('none'); // Exam is strictly optional
  const [activityType, setActivityType] = useState<StudyActivityType>('question_solving');
  const [activityLabel, setActivityLabel] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>(60);
  const [targetQuestions, setTargetQuestions] = useState<number | ''>('');
  const [correctQuestions, setCorrectQuestions] = useState<number | ''>('');
  const [wrongQuestions, setWrongQuestions] = useState<number | ''>('');
  const [skippedQuestions, setSkippedQuestions] = useState<number | ''>('');
  const [notes, setNotes] = useState<string>('');

  // Multi-activity queue so users can log e.g. Video Lectures + Note Making + MCQs together
  interface QueuedActivity {
    id: string;
    subjectId: string;
    examId: string | null;
    activityType: StudyActivityType;
    activityLabel: string | null;
    durationMinutes: number;
    targetQuestions: number | null;
    correctQuestions: number | null;
    wrongQuestions: number | null;
    skippedQuestions: number | null;
    notes: string | null;
  }
  const [queuedActivities, setQueuedActivities] = useState<QueuedActivity[]>([]);

  // Submission feedback
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavedFeedback, setIsSavedFeedback] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Draft Restoration Callback
  const handleRestoreDraft = useCallback((draft: StudySessionDraft) => {
    setStudyDate(draft.studyDate);
    setSubject(draft.subjectId);
    setExam(draft.examId ?? 'none');
    setActivityType(draft.activityType ?? 'question_solving');
    setActivityLabel(draft.activityLabel ?? '');
    setDurationMinutes(draft.durationMinutes);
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
      durationMinutes,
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

  // Load active subjects and exams from real database service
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
      } else if (subjectsRes.error && (subjectsRes.error.includes('Database tables') || subjectsRes.error.includes('schema cache'))) {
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

  // Live calculation using pure metrics engine from src/lib/metrics.ts
  const liveMetrics = useMemo(() => {
    return computeMetrics({
      correct: typeof correctQuestions === 'number' ? correctQuestions : 0,
      wrong: typeof wrongQuestions === 'number' ? wrongQuestions : 0,
      skipped: typeof skippedQuestions === 'number' ? skippedQuestions : 0,
      target: typeof targetQuestions === 'number' ? targetQuestions : null,
      durationMinutes: typeof durationMinutes === 'number' ? durationMinutes : 0,
    });
  }, [
    correctQuestions,
    wrongQuestions,
    skippedQuestions,
    targetQuestions,
    durationMinutes,
  ]);

  const handleReset = async () => {
    if (activeDraftId) {
      await discardAvailableDraft();
    }
    setDurationMinutes(60);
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

  const handleAddToQueue = () => {
    setErrorMessage(null);
    setIsSavedFeedback(false);
    if (!subject) {
      setErrorMessage('Please select a subject before adding an activity.');
      return;
    }
    if (typeof durationMinutes !== 'number' || durationMinutes <= 0) {
      setErrorMessage('Duration must be greater than zero minutes.');
      return;
    }

    const entry: QueuedActivity = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subjectId: subject,
      examId: exam === 'none' ? null : exam,
      activityType,
      activityLabel:
        activityType === 'other' ? activityLabel.trim() || null : null,
      durationMinutes: Number(durationMinutes),
      targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
      correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
      wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
      skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
      notes: notes.trim() || null,
    };

    setQueuedActivities((prev) => [...prev, entry]);
    setTargetQuestions('');
    setCorrectQuestions('');
    setWrongQuestions('');
    setSkippedQuestions('');
    setNotes('');
    setDurationMinutes(45);
  };

  const handleRemoveFromQueue = (id: string) => {
    setQueuedActivities((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSavedFeedback(false);

    if (!user?.id) {
      setErrorMessage('You must be signed in to save study sessions.');
      return;
    }

    const hasCurrentEntry =
      Boolean(subject) && typeof durationMinutes === 'number' && durationMinutes > 0;

    if (queuedActivities.length === 0 && !subject) {
      setErrorMessage('Please select or create a subject before saving.');
      return;
    }

    if (queuedActivities.length === 0 && (typeof durationMinutes !== 'number' || durationMinutes <= 0)) {
      setErrorMessage('Duration must be greater than zero minutes.');
      return;
    }

    setIsSubmitting(true);

    try {
      const entriesToSave: QueuedActivity[] = [...queuedActivities];
      if (hasCurrentEntry) {
        entriesToSave.push({
          id: 'current',
          subjectId: subject,
          examId: exam === 'none' ? null : exam,
          activityType,
          activityLabel:
            activityType === 'other' ? activityLabel.trim() || null : null,
          durationMinutes: Number(durationMinutes),
          targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
          correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
          wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
          skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
          notes: notes.trim() || null,
        });
      }

      for (const entry of entriesToSave) {
        const result = await createStudySession({
          subjectId: entry.subjectId,
          examId: entry.examId,
          activityType: entry.activityType,
          activityLabel: entry.activityLabel,
          studyDate,
          durationMinutes: entry.durationMinutes,
          targetQuestions: entry.targetQuestions,
          correctQuestions: entry.correctQuestions,
          wrongQuestions: entry.wrongQuestions,
          skippedQuestions: entry.skippedQuestions,
          notes: entry.notes,
        });

        if (result.error) {
          setErrorMessage(`${result.error}. Your draft is safely preserved on this device.`);
          return;
        }
      }

      setIsSavedFeedback(true);
      void triggerSuccessHaptic();
      await clearActiveDraft();
      setQueuedActivities([]);
      setTargetQuestions('');
      setCorrectQuestions('');
      setWrongQuestions('');
      setSkippedQuestions('');
      setNotes('');
      setActivityLabel('');
      setDurationMinutes(60);

      // Non-blocking local performance alert evaluation + OS notification
      void evaluateAndNotifyLocalAlerts();
    } catch {
      setErrorMessage('An unexpected error occurred while saving. Your draft has been preserved locally.');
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
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-standard">
      {/* Header */}
      <header className="pb-4 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Academic Data Entry
            </span>
            <span className="text-border">/</span>
            <span className="text-xs text-text-muted">Local SQLite Storage</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Log Study Session
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
            Record your real academic effort. Required parameters establish study duration;
            optional question counts power accuracy and velocity analytics.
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

      {/* Draft Recovery Banner if unfinished draft exists */}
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
          className="p-4 rounded-lg bg-danger/10 border border-danger/30 text-rose-400 text-xs sm:text-sm flex items-start gap-3 animate-in fade-in"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <span className="font-semibold block">Failed to Save Session</span>
            <span className="text-rose-400/90">{errorMessage}</span>
          </div>
        </div>
      )}

      {/* Confirmation Banner */}
      {isSavedFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-lg bg-success/10 border border-success/30 text-emerald-400 text-xs sm:text-sm flex items-start justify-between gap-3 animate-in fade-in"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">
                Session Successfully Saved to Database
              </span>
              <span className="text-emerald-400/80">
                Your study record has been persisted with row-level security.
              </span>
            </div>
          </div>
          <Link
            to={ROUTES.HISTORY}
            className="shrink-0 flex items-center gap-1 font-semibold hover:underline text-xs bg-success/20 px-3 py-1.5 rounded-md"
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
            <Card variant="glass" className="shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" />
                  <CardTitle>Required Information</CardTitle>
                </div>
                <Badge variant="primary" size="sm">
                  Mandatory Baseline
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    type="date"
                    label="Study Date *"
                    value={studyDate}
                    onChange={(e) => setStudyDate(e.target.value)}
                    leftAddon={<Calendar className="w-4 h-4" />}
                    required
                  />

                  <Input
                    type="number"
                    min="1"
                    max="1440"
                    label="Duration (Minutes) *"
                    value={durationMinutes}
                    onChange={(e) =>
                      setDurationMinutes(e.target.value ? Number(e.target.value) : '')
                    }
                    placeholder="e.g. 60"
                    helperText={`Formatted: ${formatDuration(typeof durationMinutes === 'number' ? durationMinutes : 0)}`}
                    required
                  />
                </div>

                {/* Subject Selector & Quick Add */}
                <div className="space-y-2">
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setIsAddingSubject(!isAddingSubject)}
                      className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isAddingSubject ? 'Cancel' : 'New Subject'}
                    </button>
                  </div>

                  {isAddingSubject && (
                    <div className="p-3 rounded-lg bg-surface-muted/50 border border-primary/30 flex gap-2 items-center">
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

                  <Select
                    label="Subject *"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    options={subjectOptions}
                    disabled={isLoadingLists && subjects.length === 0}
                  />
                  <p className="text-[11px] text-text-muted">
                    {subjects.length === 0
                      ? 'No subjects found. Create a subject above to record this session.'
                      : 'Subject is the fundamental unit of academic tracking.'}
                  </p>
                </div>

                {/* Study Activity / Purpose */}
                <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider">
                    Study Purpose / Activity *
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {STUDY_ACTIVITIES.map((act) => {
                      const active = activityType === act.id;
                      return (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => setActivityType(act.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                            active
                              ? 'bg-primary/25 text-white border-primary shadow-sm'
                              : 'bg-surface-muted/40 text-text-secondary border-white/10 hover:border-white/25'
                          }`}
                        >
                          {act.label}
                        </button>
                      );
                    })}
                  </div>
                  {activityType === 'other' && (
                    <Input
                      placeholder="Specify purpose (e.g. Flashcards, Lab prep)"
                      value={activityLabel}
                      onChange={(e) => setActivityLabel(e.target.value)}
                    />
                  )}
                  <p className="text-[11px] text-text-muted">
                    Track video lectures, note-making, revision, or MCQs — all study time counts toward your daily &amp; weekly totals.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Optional Parameters Section */}
            <Card variant="glass" className="shadow-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-accent" />
                  <CardTitle>Optional Context & Question Outcomes</CardTitle>
                </div>
                <Badge variant="outline" size="sm">
                  Optional Dimensions
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Exam Association — Explicitly Optional */}
                <div className="p-3.5 rounded-lg bg-surface-muted/40 border border-border-subtle/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-text-primary">
                        Exam Association
                      </span>
                      <Badge variant="default" size="sm">
                        Optional
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAddingExam(!isAddingExam)}
                      className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isAddingExam ? 'Cancel' : 'New Exam'}
                    </button>
                  </div>

                  {isAddingExam && (
                    <div className="p-3 rounded-lg bg-surface-muted/50 border border-accent/30 flex gap-2 items-center">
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
                  <p className="text-[11px] text-text-muted">
                    Leaving as 'No Exam' records this session as general subject activity
                    without forcing an exam stream.
                  </p>
                </div>

                {/* Question Breakdown */}
                <div className="space-y-3">
                  <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider block">
                    Question Solving Outcomes
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      type="number"
                      min="0"
                      label="Question Target"
                      value={targetQuestions}
                      onChange={(e) =>
                        setTargetQuestions(e.target.value ? Number(e.target.value) : '')
                      }
                      placeholder="e.g. 100"
                    />
                    <Input
                      type="number"
                      min="0"
                      label="Correct Answers"
                      value={correctQuestions}
                      onChange={(e) =>
                        setCorrectQuestions(e.target.value ? Number(e.target.value) : '')
                      }
                      placeholder="e.g. 72"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      type="number"
                      min="0"
                      label="Wrong Answers"
                      value={wrongQuestions}
                      onChange={(e) =>
                        setWrongQuestions(e.target.value ? Number(e.target.value) : '')
                      }
                      placeholder="e.g. 18"
                    />
                    <Input
                      type="number"
                      min="0"
                      label="Skipped Questions"
                      value={skippedQuestions}
                      onChange={(e) =>
                        setSkippedQuestions(e.target.value ? Number(e.target.value) : '')
                      }
                      placeholder="e.g. 10"
                      helperText="Tracked separately; not counted as attempts"
                    />
                  </div>
                </div>

                {/* Session Notes */}
                <Textarea
                  label="Session Notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key concepts reviewed, formulas practiced, or high-yield difficulty observations..."
                  rows={3}
                />

                {/* Multi-Activity Queue (Log Videos + Notes + MCQs together) */}
                <div className="p-3.5 rounded-xl bg-surface-muted/35 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <p className="text-xs font-semibold text-text-primary">
                        Combine Multiple Study Activities
                      </p>
                      <p className="text-[11px] text-text-muted">
                        Stage this activity and add another (e.g. Video Lectures + Note Making + MCQs) to save them all together.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleAddToQueue}
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      disabled={isSubmitting || !subject}
                    >
                      Add Activity to Queue
                    </Button>
                  </div>

                  {queuedActivities.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                      {queuedActivities.map((item) => {
                        const meta = getActivityMeta(item.activityType, item.activityLabel);
                        const subjName =
                          subjects.find((s) => s.id === item.subjectId)?.name ?? 'Subject';
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#011425]/60 border border-white/10 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${meta.badgeClass}`}>
                                {meta.displayLabel}
                              </span>
                              <span className="font-medium text-white truncate">
                                {subjName}
                              </span>
                              <span className="font-numeric text-text-secondary">
                                · {formatDuration(item.durationMinutes)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromQueue(item.id)}
                              className="text-xs text-rose-300 hover:text-rose-200 px-2 py-1"
                            >
                              Remove
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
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
                    {queuedActivities.length > 0 ? ` (+${queuedActivities.length} Queued)` : ''}
                  </Button>
                </div>
              </CardFooter>
            </Card>
          </div>

          {/* Right Column: Live Calculation Preview (1 Col) */}
          <div className="space-y-4">
            <Card variant="glass" className="sticky top-20 border-primary/30 shadow-glow">
              <CardHeader className="bg-primary/10 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <CardTitle className="font-heading text-base font-bold text-white tracking-tight">Session Preview</CardTitle>
                </div>
                <Badge variant="primary" size="sm" className="font-numeric text-[10px] tracking-wider uppercase">
                  Live Engine
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3.5 p-5">
                <div className="p-4 rounded-xl bg-surface/70 backdrop-blur-md border border-white/[0.08] space-y-1 shadow-sm transition-all hover:border-primary/40">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block">
                    Attempted Questions
                  </span>
                  <div className="font-numeric text-3xl font-extrabold text-white tabular-nums tracking-tight">
                    {liveMetrics.attempted}
                  </div>
                  <span className="text-[11px] text-text-muted">
                    Correct ({correctQuestions || 0}) + Wrong ({wrongQuestions || 0})
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-b from-emerald-950/30 to-[#011425]/70 backdrop-blur-md border border-emerald-500/30 space-y-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_4px_12px_rgba(1,20,37,0.5)]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/90 block">
                    Accuracy Rate
                  </span>
                  <div className="font-numeric text-3xl font-extrabold text-emerald-400 tabular-nums tracking-tight">
                    {formatPercentage(liveMetrics.accuracy)}
                  </div>
                  <span className="text-[11px] text-emerald-400/70">
                    Correct / Attempted × 100
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-b from-[#1F4959]/40 to-[#011425]/70 backdrop-blur-md border border-[#5C7C89]/35 space-y-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_4px_12px_rgba(1,20,37,0.5)]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#c4d4dc] block">
                    Target Completion
                  </span>
                  <div className="font-numeric text-3xl font-extrabold text-white tabular-nums tracking-tight">
                    {formatPercentage(liveMetrics.targetCompletion)}
                  </div>
                  <span className="text-[11px] text-[#8ca3af]">
                    Attempted / Target (Capped at 100%)
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-b from-[#1F4959]/30 to-[#011425]/70 backdrop-blur-md border border-white/10 space-y-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15),0_4px_12px_rgba(1,20,37,0.5)]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#c4d4dc] block">
                    Solving Velocity
                  </span>
                  <div className="font-numeric text-3xl font-extrabold text-white tabular-nums tracking-tight">
                    {liveMetrics.questionsPerHour != null
                      ? `${liveMetrics.questionsPerHour}/hr`
                      : 'N/A'}
                  </div>
                  <span className="text-[11px] text-[#8ca3af]">
                    Attempted / Study Hours
                  </span>
                </div>

                <div className="pt-2 text-[11px] text-text-muted/80 flex items-center gap-1.5 border-t border-white/[0.08]">
                  <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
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
