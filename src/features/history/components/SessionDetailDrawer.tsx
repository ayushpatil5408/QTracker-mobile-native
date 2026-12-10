import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Badge, Button, IconButton } from '@/components/ui';
import { ActivityPurposeBadge } from '@/components/sessions/ActivityPurposeBadge';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { cn } from '@/lib/utils';
import { computeMetrics } from '@/lib/metrics';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import {
  getSessionMcqMinutes,
  isQuestionSession,
  resolveSessionBlocks,
} from '@/lib/activityBlocks';
import type { StudySessionWithRelations } from '@/types';
import {
  X,
  Clock,
  Target,
  Award,
  Zap,
  Edit2,
  Trash2,
  FileText,
  Percent,
  CheckCircle2,
  XCircle,
  SkipForward,
  Layers,
} from 'lucide-react';

interface SessionDetailDrawerProps {
  session: StudySessionWithRelations | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (session: StudySessionWithRelations) => void;
  onDelete: (sessionId: string) => void;
}

export const SessionDetailDrawer: React.FC<SessionDetailDrawerProps> = ({
  session,
  isOpen,
  onClose,
  onEdit,
  onDelete,
}) => {
  const drawerRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(isOpen && Boolean(session));
  const [cachedSession, setCachedSession] = useState<StudySessionWithRelations | null>(
    session
  );

  useFocusTrap(drawerRef, isOpen && shouldRender && Boolean(session));

  useEffect(() => {
    if (session) {
      setCachedSession(session);
    }
  }, [session]);

  useEffect(() => {
    if (isOpen && session) {
      setShouldRender(true);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isOpen, session]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const activeSession = session ?? cachedSession;
  if (!shouldRender || !activeSession) return null;

  const state = isOpen ? 'open' : 'closed';
  const blocks = resolveSessionBlocks(activeSession);
  const hasMcq = isQuestionSession(activeSession);
  const mcqMinutes = getSessionMcqMinutes(activeSession);

  const metrics = hasMcq
    ? computeMetrics({
        correct: activeSession.correctQuestions ?? 0,
        wrong: activeSession.wrongQuestions ?? 0,
        skipped: activeSession.skippedQuestions ?? 0,
        target: activeSession.targetQuestions ?? null,
        durationMinutes: mcqMinutes > 0 ? mcqMinutes : activeSession.durationMinutes,
      })
    : {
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

  const isTimeOnly =
    !hasMcq ||
    (activeSession.correctQuestions == null &&
      activeSession.wrongQuestions == null) ||
    metrics.attempted === 0;

  return createPortal(
    <div
      role="presentation"
      data-state={state}
      aria-hidden={!isOpen ? true : undefined}
      className={cn(
        'overlay-backdrop fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm',
        !isOpen && 'pointer-events-none'
      )}
      onClick={(e) => {
        if (isOpen && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-detail-title"
        data-state={state}
        tabIndex={-1}
        className="overlay-panel w-full max-w-md sm:max-w-lg bg-surface-1 border-l border-line-strong h-full flex flex-col outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-line bg-surface-2/60">
          <div className="space-y-1.5 pr-4">
            <div className="flex items-center gap-2">
              <span className="label-micro text-ink-muted-aa flex items-center gap-1.5">
                <span className="signal-dot" aria-hidden="true" />
                Session Audit Detail
              </span>
              <span className="text-ink-muted-aa">/</span>
              <span className="font-mono text-xs text-ink-muted-aa">
                {activeSession.studyDate}
              </span>
            </div>
            <h2 id="session-detail-title" className="text-xl font-bold text-ink">
              {activeSession.subject?.name ?? 'General Study'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {activeSession.exam?.name ? (
                <Badge variant="primary" size="sm">
                  {activeSession.exam.name}
                </Badge>
              ) : (
                <Badge variant="outline" size="sm">
                  No Exam Stream
                </Badge>
              )}
              {isTimeOnly && (
                <Badge variant="outline" size="sm">
                  Study Time Only
                </Badge>
              )}
            </div>
          </div>
          <IconButton
            icon={<X className="w-5 h-5" />}
            ariaLabel="Close session detail"
            size="sm"
            onClick={onClose}
          />
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
          {/* Activity Blocks Breakdown */}
          <div>
            <h3 className="label-micro text-ink-muted-aa mb-3 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-ink" />
              Activity Blocks ({blocks.length})
            </h3>
            <div className="space-y-2">
              {blocks.map((block) => (
                <div
                  key={block.id}
                  className="p-3 rounded-control bg-surface-2 border border-line flex items-center justify-between gap-2"
                >
                  <ActivityPurposeBadge
                    purpose={block.purpose}
                    customLabel={block.customLabel}
                  />
                  <span className="font-mono text-xs font-semibold text-ink num">
                    {formatDuration(block.minutes)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Core Analytical Metrics Grid */}
          <div>
            <h3 className="label-micro text-ink-muted-aa mb-3 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-ink" />
              Canonical Performance Metrics
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Duration
                </div>
                <div className="font-dot text-lg text-ink mt-1 num">
                  {formatDuration(activeSession.durationMinutes)}
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa flex items-center gap-1">
                  <Award className="w-3 h-3 text-data-correct" />
                  Accuracy
                </div>
                <div className="font-dot text-lg mt-1 num">
                  {metrics.accuracy !== null ? (
                    <span
                      className={
                        metrics.accuracy >= 75
                          ? 'text-data-correct'
                          : metrics.accuracy >= 50
                            ? 'text-data-skipped'
                            : 'text-signal-text'
                      }
                    >
                      {formatPercentage(metrics.accuracy)}
                    </span>
                  ) : (
                    <span className="text-ink-muted-aa">—</span>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  Attempted
                </div>
                <div className="font-dot text-lg text-ink mt-1 num">
                  {metrics.attempted}
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa">Questions / Hr</div>
                <div className="font-dot text-lg text-ink mt-1 num">
                  {metrics.questionsPerHour !== null ? `${metrics.questionsPerHour}/h` : '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa">Correct / Hr</div>
                <div className="font-dot text-lg text-ink mt-1 num">
                  {metrics.correctQuestionsPerHour !== null
                    ? `${metrics.correctQuestionsPerHour}/h`
                    : '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-control bg-surface-2 border border-line">
                <div className="label-micro text-ink-muted-aa flex items-center gap-1">
                  <Percent className="w-3 h-3" />
                  Target Met
                </div>
                <div className="font-dot text-lg text-ink mt-1 num">
                  {metrics.targetCompletion !== null
                    ? formatPercentage(metrics.targetCompletion)
                    : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Raw Question Counts Breakdown */}
          {!isTimeOnly && (
            <div>
              <h3 className="label-micro text-ink-muted-aa mb-3 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-ink" />
                Raw Question Outcomes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-control bg-surface-2 border border-line">
                  <div className="label-micro text-data-correct flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Correct
                  </div>
                  <div className="font-dot text-xl text-data-correct mt-0.5 num">
                    {activeSession.correctQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-control bg-surface-2 border border-line">
                  <div className="label-micro text-signal-text flex items-center gap-1">
                    <XCircle className="w-3 h-3" />
                    Wrong
                  </div>
                  <div className="font-dot text-xl text-signal-text mt-0.5 num">
                    {activeSession.wrongQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-control bg-surface-2 border border-line">
                  <div className="label-micro text-ink-muted-aa flex items-center gap-1">
                    <SkipForward className="w-3 h-3" />
                    Skipped
                  </div>
                  <div className="font-dot text-xl text-ink-muted-aa mt-0.5 num">
                    {activeSession.skippedQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-control bg-surface-2 border border-line">
                  <div className="label-micro text-ink-muted-aa">Target</div>
                  <div className="font-dot text-xl text-ink mt-0.5 num">
                    {activeSession.targetQuestions ?? '—'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Notes Section */}
          <div>
            <h3 className="label-micro text-ink-muted-aa mb-2 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-ink" />
              Session Notes
            </h3>
            <div className="p-3.5 rounded-control bg-surface-2 border border-line text-ink-secondary text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
              {activeSession.notes?.trim() ? (
                activeSession.notes
              ) : (
                <span className="italic text-ink-muted-aa">
                  No notes recorded for this session.
                </span>
              )}
            </div>
          </div>

          {/* Metadata Section */}
          <div className="pt-2 border-t border-line space-y-1 text-[11px] text-ink-muted-aa font-mono">
            <div>Session ID: {activeSession.id}</div>
            <div>Recorded: {new Date(activeSession.createdAt).toLocaleString()}</div>
            {activeSession.updatedAt &&
              activeSession.updatedAt !== activeSession.createdAt && (
                <div>
                  Last Updated: {new Date(activeSession.updatedAt).toLocaleString()}
                </div>
              )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-line bg-surface-2/60">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(activeSession.id)}
            className="text-ink-muted-aa hover:text-signal-text text-xs"
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            Delete
          </Button>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onEdit(activeSession)}
              leftIcon={<Edit2 className="w-3.5 h-3.5" />}
              className="text-xs"
            >
              Edit Session
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
