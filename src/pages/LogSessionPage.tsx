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
  listStudySessions,
  processAndPersistAlerts,
} from '@/services';
import { useAuth } from '@/context/AuthContext';
import { useDraftManager } from '@/hooks/useDraftManager';
import { saveDraft, generateClientSubmissionId } from '@/lib/draftStorage';
import { DraftRecoveryBanner } from '@/components/sessions/DraftRecoveryBanner';
import { PendingSubmissionBanner } from '@/components/sessions/PendingSubmissionBanner';
import { DraftStatusIndicator } from '@/components/sessions/DraftStatusIndicator';
import type { Subject, Exam, StudySessionDraft } from '@/types';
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
  const [durationMinutes, setDurationMinutes] = useState<number | ''>(60);
  const [targetQuestions, setTargetQuestions] = useState<number | ''>('');
  const [correctQuestions, setCorrectQuestions] = useState<number | ''>('');
  const [wrongQuestions, setWrongQuestions] = useState<number | ''>('');
  const [skippedQuestions, setSkippedQuestions] = useState<number | ''>('');
  const [notes, setNotes] = useState<string>('');

  // Submission feedback
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavedFeedback, setIsSavedFeedback] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Draft Restoration Callback
  const handleRestoreDraft = useCallback((draft: StudySessionDraft) => {
    setStudyDate(draft.studyDate);
    setSubject(draft.subjectId);
    setExam(draft.examId ?? 'none');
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
    isOnline,
    availableDraft,
    pendingSubmission,
    activeDraftId,
    isSavingDraft,
    isSyncing,
    lastSavedAt,
    isDiscarding,
    saveDraftNow,
    retryPendingSubmission,
    resumeAvailableDraft,
    discardAvailableDraft,
    resumePendingSubmission,
    discardPendingSubmission,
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

  const pendingSubmissionSubjectName = useMemo(() => {
    if (!pendingSubmission?.subjectId) return undefined;
    return subjects.find((s) => s.id === pendingSubmission.subjectId)?.name;
  }, [pendingSubmission, subjects]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSavedFeedback(false);

    if (!user) {
      setErrorMessage('You must be signed in to log study sessions.');
      return;
    }

    if (!subject) {
      setErrorMessage('Please select or create a subject first.');
      return;
    }

    if (!studyDate) {
      setErrorMessage('Study date is required.');
      return;
    }

    if (typeof durationMinutes !== 'number' || durationMinutes <= 0) {
      setErrorMessage('Duration must be greater than zero minutes.');
      return;
    }

    setIsSubmitting(true);

    const clientSubmissionId =
      pendingSubmission?.clientSubmissionId ||
      generateClientSubmissionId(user.id);

    try {
      if (!isOnline) {
        // Step 10: Offline state - preserve safely in IndexedDB as pending_submission
        await saveDraft(
          {
            id: activeDraftId || undefined,
            studyDate,
            subjectId: subject,
            examId: exam === 'none' ? null : exam,
            durationMinutes: Number(durationMinutes),
            targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
            correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
            wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
            skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
            notes,
            status: 'pending_submission',
            clientSubmissionId,
          },
          user.id
        );

        setErrorMessage(
          'Network offline. Your study session draft has been safely saved locally to this device and can be submitted when reconnected.'
        );
        return;
      }

      const result = await createStudySession({
        subjectId: subject,
        examId: exam === 'none' ? null : exam,
        studyDate,
        durationMinutes: Number(durationMinutes),
        targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
        correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
        wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
        skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
        notes: notes.trim() || null,
        clientSubmissionId,
      });

      if (result.error) {
        // Guarantee draft is preserved in IndexedDB as pending_submission when server creation fails
        await saveDraft(
          {
            id: activeDraftId || undefined,
            studyDate,
            subjectId: subject,
            examId: exam === 'none' ? null : exam,
            durationMinutes: Number(durationMinutes),
            targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
            correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
            wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
            skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
            notes,
            status: 'pending_submission',
            clientSubmissionId,
          },
          user.id
        );

        setErrorMessage(
          !isOnline
            ? 'Network offline. Your study session draft has been safely saved locally to this device and can be submitted when reconnected.'
            : `${result.error}. Your draft is safely preserved on this device.`
        );
      } else {
        setIsSavedFeedback(true);
        // Confirmed server persistence: Clear local draft / pending record from IndexedDB
        await clearActiveDraft();
        // Clear question inputs and notes, keep subject and date
        setTargetQuestions('');
        setCorrectQuestions('');
        setWrongQuestions('');
        setSkippedQuestions('');
        setNotes('');
        setDurationMinutes(60);

        // Non-blocking performance alert evaluation
        listStudySessions({})
          .then((sessionsRes) => {
            if (sessionsRes.data) {
              processAndPersistAlerts(sessionsRes.data).catch(() => {});
            }
          })
          .catch(() => {});
      }
    } catch {
      await saveDraft(
        {
          id: activeDraftId || undefined,
          studyDate,
          subjectId: subject,
          examId: exam === 'none' ? null : exam,
          durationMinutes: Number(durationMinutes),
          targetQuestions: typeof targetQuestions === 'number' ? targetQuestions : null,
          correctQuestions: typeof correctQuestions === 'number' ? correctQuestions : null,
          wrongQuestions: typeof wrongQuestions === 'number' ? wrongQuestions : null,
          skippedQuestions: typeof skippedQuestions === 'number' ? skippedQuestions : null,
          notes,
          status: 'pending_submission',
          clientSubmissionId,
        },
        user.id
      );

      setErrorMessage(
        !isOnline
          ? 'Network offline. Your study session draft has been safely saved locally to this device and can be submitted when reconnected.'
          : 'An unexpected connection error occurred. Your draft has been preserved locally.'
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
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-standard">
      {/* Header */}
      <header className="pb-4 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Academic Data Entry
            </span>
            <span className="text-border">/</span>
            <span className="text-xs text-text-muted">PostgreSQL Persistent Storage</span>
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
            isOnline={isOnline}
            isSaving={isSavingDraft}
            isSyncing={isSyncing || isSubmitting}
            hasPendingSubmission={Boolean(pendingSubmission)}
            lastSavedAt={lastSavedAt}
            hasActiveDraft={Boolean(activeDraftId)}
          />
        </div>
      </header>

      {/* Pending Submission Banner if offline submission exists */}
      {pendingSubmission && (
        <PendingSubmissionBanner
          submission={pendingSubmission}
          subjectName={pendingSubmissionSubjectName}
          isOnline={isOnline}
          isSyncing={isSyncing}
          onRetry={async () => {
            setErrorMessage(null);
            const res = await retryPendingSubmission(pendingSubmission);
            if (res.success) {
              setIsSavedFeedback(true);
              listStudySessions({})
                .then((sessionsRes) => {
                  if (sessionsRes.data) {
                    processAndPersistAlerts(sessionsRes.data).catch(() => {});
                  }
                })
                .catch(() => {});
            } else if (res.error) {
              setErrorMessage(
                res.isOffline
                  ? 'Network offline. Your study session draft has been safely saved locally to this device and can be submitted when reconnected.'
                  : `${res.error}. Your draft is safely preserved on this device.`
              );
            }
          }}
          onResume={resumePendingSubmission}
          onDiscard={() => void discardPendingSubmission()}
          isDiscarding={isDiscarding}
        />
      )}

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
            <span className="font-semibold block">
              {errorMessage.includes('Database tables') || errorMessage.includes('schema cache')
                ? 'Database Setup Required'
                : 'Failed to Save Session'}
            </span>
            <span className="text-rose-400/90">{errorMessage}</span>
            {(errorMessage.includes('full_schema.sql') || errorMessage.includes('schema cache')) && (
              <div className="pt-2 text-xs text-rose-300 flex items-center gap-1.5 flex-wrap">
                <span>Please open your</span>
                <a
                  href="https://supabase.com/dashboard/project/wpoalhgnhtttvdhvtvme/sql/new"
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-semibold hover:text-white inline-flex items-center gap-1"
                >
                  Supabase SQL Editor <ArrowRight className="w-3 h-3 inline" />
                </a>
                <span>and run</span>
                <code className="bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-500/30 text-rose-200 font-mono">
                  supabase/full_schema.sql
                </code>
              </div>
            )}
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
                    isLoading={isSubmitting || isSyncing}
                    disabled={isSubmitting || isSyncing || subjects.length === 0}
                  >
                    Save Study Session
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
