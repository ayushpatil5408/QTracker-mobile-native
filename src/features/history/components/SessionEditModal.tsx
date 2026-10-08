import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  Input,
  Select,
  Textarea,
  Button,
} from '@/components/ui';
import { computeMetrics } from '@/lib/metrics';
import { formatPercentage } from '@/lib/formatters';
import { updateStudySession } from '@/services';
import type { StudySessionWithRelations, Subject, Exam } from '@/types';
import {
  Target,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface SessionEditModalProps {
  session: StudySessionWithRelations | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (updatedSession: StudySessionWithRelations) => void;
  subjects: Subject[];
  exams: Exam[];
}

export const SessionEditModal: React.FC<SessionEditModalProps> = ({
  session,
  isOpen,
  onClose,
  onUpdated,
  subjects,
  exams,
}) => {
  // Form State
  const [studyDate, setStudyDate] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [examId, setExamId] = useState<string>('none');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>(60);
  const [targetQuestions, setTargetQuestions] = useState<number | ''>('');
  const [correctQuestions, setCorrectQuestions] = useState<number | ''>('');
  const [wrongQuestions, setWrongQuestions] = useState<number | ''>('');
  const [skippedQuestions, setSkippedQuestions] = useState<number | ''>('');
  const [notes, setNotes] = useState<string>('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize form state when session changes
  useEffect(() => {
    if (session) {
      setStudyDate(session.studyDate);
      setSubjectId(session.subjectId);
      setExamId(session.examId ?? 'none');
      setDurationMinutes(session.durationMinutes);
      setTargetQuestions(session.targetQuestions ?? '');
      setCorrectQuestions(session.correctQuestions ?? '');
      setWrongQuestions(session.wrongQuestions ?? '');
      setSkippedQuestions(session.skippedQuestions ?? '');
      setNotes(session.notes ?? '');
      setErrorMessage(null);
    }
  }, [session]);

  // Real-time live metrics preview using canonical metric engine
  const liveMetrics = useMemo(() => {
    return computeMetrics({
      correct: typeof correctQuestions === 'number' ? correctQuestions : 0,
      wrong: typeof wrongQuestions === 'number' ? wrongQuestions : 0,
      skipped: typeof skippedQuestions === 'number' ? skippedQuestions : 0,
      target: typeof targetQuestions === 'number' ? targetQuestions : null,
      durationMinutes: typeof durationMinutes === 'number' ? durationMinutes : 0,
    });
  }, [correctQuestions, wrongQuestions, skippedQuestions, targetQuestions, durationMinutes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    setErrorMessage(null);

    // Validation
    if (!studyDate.trim()) {
      setErrorMessage('Study date is required.');
      return;
    }

    if (!subjectId) {
      setErrorMessage('A subject must be selected.');
      return;
    }

    if (durationMinutes === '' || durationMinutes <= 0) {
      setErrorMessage('Study duration must be greater than zero minutes.');
      return;
    }

    if (typeof targetQuestions === 'number' && targetQuestions < 0) {
      setErrorMessage('Target questions cannot be negative.');
      return;
    }
    if (typeof correctQuestions === 'number' && correctQuestions < 0) {
      setErrorMessage('Correct questions cannot be negative.');
      return;
    }
    if (typeof wrongQuestions === 'number' && wrongQuestions < 0) {
      setErrorMessage('Wrong questions cannot be negative.');
      return;
    }
    if (typeof skippedQuestions === 'number' && skippedQuestions < 0) {
      setErrorMessage('Skipped questions cannot be negative.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await updateStudySession(session.id, {
        studyDate,
        subjectId,
        examId: examId === 'none' ? null : examId,
        durationMinutes: Number(durationMinutes),
        targetQuestions: targetQuestions === '' ? null : Number(targetQuestions),
        correctQuestions: correctQuestions === '' ? null : Number(correctQuestions),
        wrongQuestions: wrongQuestions === '' ? null : Number(wrongQuestions),
        skippedQuestions: skippedQuestions === '' ? null : Number(skippedQuestions),
        notes: notes.trim() || null,
      });

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      if (res.data) {
        onUpdated(res.data);
        onClose();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update study session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const subjectOptions = subjects.map((s) => ({
    value: s.id,
    label: s.name,
  }));

  const examOptions = [
    { value: 'none', label: 'No Exam (General Academic Work)' },
    ...exams.map((e) => ({
      value: e.id,
      label: e.name,
    })),
  ];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Study Session"
      description="Update time, question outcomes, or subject/exam stream for this historical record."
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-md bg-danger/10 border border-danger/30 text-rose-400 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Date and Duration Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit-study-date" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
              Study Date *
            </label>
            <Input
              id="edit-study-date"
              type="date"
              value={studyDate}
              onChange={(e) => setStudyDate(e.target.value)}
              required
              className="font-mono text-xs"
            />
          </div>

          <div>
            <label htmlFor="edit-duration" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
              Duration (Minutes) *
            </label>
            <Input
              id="edit-duration"
              type="number"
              min="1"
              max="1440"
              value={durationMinutes}
              onChange={(e) =>
                setDurationMinutes(e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value, 10)))
              }
              required
              className="font-mono text-xs"
            />
          </div>
        </div>

        {/* Subject and Exam Stream Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="edit-subject" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
              Subject *
            </label>
            <Select
              id="edit-subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              options={subjectOptions}
              required
            />
          </div>

          <div>
            <label htmlFor="edit-exam" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
              Exam Stream
            </label>
            <Select
              id="edit-exam"
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              options={examOptions}
            />
          </div>
        </div>

        {/* Question Activity Inputs Grid */}
        <div className="pt-2 border-t border-border/60">
          <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-primary" />
            Question Activity (Leave blank for time-only)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="edit-target" className="block text-[11px] font-medium text-text-muted mb-1">
                Target
              </label>
              <Input
                id="edit-target"
                type="number"
                min="0"
                placeholder="—"
                value={targetQuestions}
                onChange={(e) =>
                  setTargetQuestions(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10)))
                }
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label htmlFor="edit-correct" className="block text-[11px] font-medium text-emerald-400 mb-1">
                Correct
              </label>
              <Input
                id="edit-correct"
                type="number"
                min="0"
                placeholder="—"
                value={correctQuestions}
                onChange={(e) =>
                  setCorrectQuestions(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10)))
                }
                className="font-mono text-xs border-emerald-500/30"
              />
            </div>

            <div>
              <label htmlFor="edit-wrong" className="block text-[11px] font-medium text-rose-400 mb-1">
                Wrong
              </label>
              <Input
                id="edit-wrong"
                type="number"
                min="0"
                placeholder="—"
                value={wrongQuestions}
                onChange={(e) =>
                  setWrongQuestions(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10)))
                }
                className="font-mono text-xs border-rose-500/30"
              />
            </div>

            <div>
              <label htmlFor="edit-skipped" className="block text-[11px] font-medium text-text-muted mb-1">
                Skipped
              </label>
              <Input
                id="edit-skipped"
                type="number"
                min="0"
                placeholder="—"
                value={skippedQuestions}
                onChange={(e) =>
                  setSkippedQuestions(e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10)))
                }
                className="font-mono text-xs"
              />
            </div>
          </div>
        </div>

        {/* Live Metrics Cockpit Preview Strip */}
        <div className="p-3.5 rounded-xl bg-surface-muted/30 backdrop-blur-md border border-white/[0.06] grid grid-cols-3 gap-2 text-center shadow-2xs">
          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted">Attempted</div>
            <div className="font-numeric text-base font-bold text-text-primary mt-0.5 tracking-tight">
              {liveMetrics.attempted}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted">Accuracy</div>
            <div className="font-numeric text-base font-bold mt-0.5 tracking-tight">
              {liveMetrics.accuracy !== null ? (
                <span
                  className={
                    liveMetrics.accuracy >= 75
                      ? 'text-emerald-400'
                      : liveMetrics.accuracy >= 50
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }
                >
                  {formatPercentage(liveMetrics.accuracy)}
                </span>
              ) : (
                <span className="text-text-muted font-sans font-normal">—</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted">Pacing</div>
            <div className="font-numeric text-base font-bold text-text-primary mt-0.5 tracking-tight">
              {liveMetrics.questionsPerHour !== null ? `${liveMetrics.questionsPerHour}/h` : '—'}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label htmlFor="edit-notes" className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
            Session Notes
          </label>
          <Textarea
            id="edit-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key concepts reviewed, formulas practiced, or observations..."
            className="text-xs"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
            Save Corrections
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
