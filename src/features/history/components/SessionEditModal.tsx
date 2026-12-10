import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  Input,
  Select,
  Textarea,
  Button,
} from '@/components/ui';
import { ACTIVITY_PURPOSES } from '@/components/sessions/activityPurposeOptions';
import { computeMetrics } from '@/lib/metrics';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import {
  MAX_ACTIVITY_BLOCKS,
  MAX_CUSTOM_LABEL_LENGTH,
  getMcqBlockMinutes,
  hasMcqBlock,
  normalizeActivityBlocks,
  resolveSessionBlocks,
  sumBlockMinutes,
  syncLegacyActivityFromBlocks,
  validateActivityBlocks,
} from '@/lib/activityBlocks';
import { generateUuid } from '@/lib/uuid';
import { updateStudySession } from '@/services';
import type {
  ActivityBlock,
  StudySessionWithRelations,
  Subject,
  Exam,
} from '@/types';
import {
  Target,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
  const [studyDate, setStudyDate] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [examId, setExamId] = useState<string>('none');
  const [activityBlocks, setActivityBlocks] = useState<ActivityBlock[]>([]);
  const [targetQuestions, setTargetQuestions] = useState<number | ''>('');
  const [correctQuestions, setCorrectQuestions] = useState<number | ''>('');
  const [wrongQuestions, setWrongQuestions] = useState<number | ''>('');
  const [skippedQuestions, setSkippedQuestions] = useState<number | ''>('');
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      setStudyDate(session.studyDate);
      setSubjectId(session.subjectId);
      setExamId(session.examId ?? 'none');
      setActivityBlocks(resolveSessionBlocks(session));
      setTargetQuestions(session.targetQuestions ?? '');
      setCorrectQuestions(session.correctQuestions ?? '');
      setWrongQuestions(session.wrongQuestions ?? '');
      setSkippedQuestions(session.skippedQuestions ?? '');
      setNotes(session.notes ?? '');
      setErrorMessage(null);
    }
  }, [session]);

  const totalMinutes = useMemo(
    () => sumBlockMinutes(activityBlocks),
    [activityBlocks]
  );
  const mcqMinutes = useMemo(
    () => getMcqBlockMinutes(activityBlocks),
    [activityBlocks]
  );
  const hasMcq = useMemo(() => hasMcqBlock(activityBlocks), [activityBlocks]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    setErrorMessage(null);

    if (!studyDate.trim()) {
      setErrorMessage('Study date is required.');
      return;
    }

    if (!subjectId) {
      setErrorMessage('A subject must be selected.');
      return;
    }

    const questionCounts = hasMcq
      ? {
          targetQuestions: targetQuestions === '' ? null : Number(targetQuestions),
          correctQuestions: correctQuestions === '' ? null : Number(correctQuestions),
          wrongQuestions: wrongQuestions === '' ? null : Number(wrongQuestions),
          skippedQuestions: skippedQuestions === '' ? null : Number(skippedQuestions),
        }
      : {
          targetQuestions: null,
          correctQuestions: null,
          wrongQuestions: null,
          skippedQuestions: null,
        };

    const normalizedBlocks = normalizeActivityBlocks(activityBlocks);
    const blockErr = validateActivityBlocks(normalizedBlocks, questionCounts);
    if (blockErr) {
      setErrorMessage(blockErr);
      return;
    }

    const durationSum = sumBlockMinutes(normalizedBlocks);
    if (durationSum <= 0) {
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

    const synced = syncLegacyActivityFromBlocks(normalizedBlocks);

    setIsSubmitting(true);

    try {
      const res = await updateStudySession(session.id, {
        studyDate,
        subjectId,
        examId: examId === 'none' ? null : examId,
        activityType: synced.activityType,
        activityLabel: synced.activityLabel,
        activityBlocks: normalizedBlocks,
        durationMinutes: durationSum,
        targetQuestions: questionCounts.targetQuestions,
        correctQuestions: questionCounts.correctQuestions,
        wrongQuestions: questionCounts.wrongQuestions,
        skippedQuestions: questionCounts.skippedQuestions,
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
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to update study session.'
      );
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
      description="Update activity blocks, time, question outcomes, or subject/exam stream."
      className="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-control bg-signal/15 border border-signal/35 text-signal-text text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Date, Subject, Exam */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="edit-study-date"
              className="block label-micro text-ink-muted-aa mb-1"
            >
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
            <label
              htmlFor="edit-subject"
              className="block label-micro text-ink-muted-aa mb-1"
            >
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
            <label
              htmlFor="edit-exam"
              className="block label-micro text-ink-muted-aa mb-1"
            >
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

        {/* Activity Blocks */}
        <div className="space-y-2.5 pt-2 border-t border-line">
          <div className="flex items-center justify-between gap-2">
            <span className="label-micro text-ink-muted-aa">
              Activity Blocks · Total {formatDuration(totalMinutes)}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddBlock}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              disabled={activityBlocks.length >= MAX_ACTIVITY_BLOCKS}
            >
              Add Block
            </Button>
          </div>

          <div className="space-y-2.5">
            {activityBlocks.map((block, index) => {
              const durationId = index === 0 ? 'edit-duration' : `edit-duration-${index}`;
              return (
                <div
                  key={block.id}
                  className="p-3 rounded-control bg-surface-2 border border-line space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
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
                              'px-2.5 py-1 rounded-pill text-[11px] font-medium border transition-colors inline-flex items-center gap-1.5 press',
                              active
                                ? 'bg-surface-hover text-ink border-line-strong font-semibold'
                                : 'bg-surface-1 text-ink-muted-aa border-line hover:text-ink'
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: purposeOpt.cssVar }}
                            />
                            <span>{purposeOpt.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                    {activityBlocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBlock(block.id)}
                        aria-label={`Remove block ${index + 1}`}
                        className="text-signal-text hover:underline text-xs p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {block.purpose === 'custom' && (
                    <Input
                      placeholder="Custom label (max 40 chars)"
                      maxLength={MAX_CUSTOM_LABEL_LENGTH}
                      value={block.customLabel ?? ''}
                      onChange={(e) =>
                        updateBlock(block.id, { customLabel: e.target.value })
                      }
                      className="text-xs"
                    />
                  )}

                  <div>
                    <label
                      htmlFor={durationId}
                      className="block label-micro text-ink-muted-aa mb-1"
                    >
                      {index === 0
                        ? 'Duration (Minutes) *'
                        : 'Block Duration (Minutes) *'}
                    </label>
                    <Input
                      id={durationId}
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="1440"
                      value={block.minutes || ''}
                      onChange={(e) =>
                        updateBlock(block.id, {
                          minutes:
                            e.target.value === ''
                              ? 0
                              : Math.max(1, parseInt(e.target.value, 10)),
                        })
                      }
                      required={index === 0}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Question Activity Inputs Grid */}
        <div
          className={cn(
            'pt-2 border-t border-line space-y-2 transition-opacity',
            !hasMcq && 'opacity-50'
          )}
        >
          <div className="label-micro text-ink-muted-aa flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-ink" />
            <span>
              {hasMcq
                ? 'MCQ Question Activity (Optional)'
                : 'Add an MCQ block to edit question outcomes'}
            </span>
          </div>
          {hasMcq && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="edit-target"
                  className="block text-[11px] font-medium text-ink-muted-aa mb-1"
                >
                  Target
                </label>
                <Input
                  id="edit-target"
                  type="number"
                  min="0"
                  placeholder="—"
                  value={targetQuestions}
                  onChange={(e) =>
                    setTargetQuestions(
                      e.target.value === ''
                        ? ''
                        : Math.max(0, parseInt(e.target.value, 10))
                    )
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-correct"
                  className="block text-[11px] font-medium text-data-correct mb-1"
                >
                  Correct
                </label>
                <Input
                  id="edit-correct"
                  type="number"
                  min="0"
                  placeholder="—"
                  value={correctQuestions}
                  onChange={(e) =>
                    setCorrectQuestions(
                      e.target.value === ''
                        ? ''
                        : Math.max(0, parseInt(e.target.value, 10))
                    )
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-wrong"
                  className="block text-[11px] font-medium text-signal-text mb-1"
                >
                  Wrong
                </label>
                <Input
                  id="edit-wrong"
                  type="number"
                  min="0"
                  placeholder="—"
                  value={wrongQuestions}
                  onChange={(e) =>
                    setWrongQuestions(
                      e.target.value === ''
                        ? ''
                        : Math.max(0, parseInt(e.target.value, 10))
                    )
                  }
                  className="font-mono text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-skipped"
                  className="block text-[11px] font-medium text-ink-muted-aa mb-1"
                >
                  Skipped
                </label>
                <Input
                  id="edit-skipped"
                  type="number"
                  min="0"
                  placeholder="—"
                  value={skippedQuestions}
                  onChange={(e) =>
                    setSkippedQuestions(
                      e.target.value === ''
                        ? ''
                        : Math.max(0, parseInt(e.target.value, 10))
                    )
                  }
                  className="font-mono text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Metrics Cockpit Preview Strip */}
        <div className="p-3.5 rounded-control bg-surface-2 border border-line grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="label-micro text-ink-muted-aa">Attempted</div>
            <div className="font-dot text-base text-ink mt-0.5 num">
              {liveMetrics.attempted}
            </div>
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Accuracy</div>
            <div className="font-dot text-base mt-0.5 num">
              {liveMetrics.accuracy !== null ? (
                <span
                  className={
                    liveMetrics.accuracy >= 75
                      ? 'text-data-correct'
                      : liveMetrics.accuracy >= 50
                        ? 'text-data-skipped'
                        : 'text-signal-text'
                  }
                >
                  {formatPercentage(liveMetrics.accuracy)}
                </span>
              ) : (
                <span className="text-ink-muted-aa">—</span>
              )}
            </div>
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Pacing</div>
            <div className="font-dot text-base text-ink mt-0.5 num">
              {liveMetrics.questionsPerHour !== null
                ? `${liveMetrics.questionsPerHour}/h`
                : '—'}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="edit-notes"
            className="block label-micro text-ink-muted-aa mb-1"
          >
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
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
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
