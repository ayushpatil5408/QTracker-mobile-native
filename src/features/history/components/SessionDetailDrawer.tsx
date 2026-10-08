import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Badge, Button, IconButton } from '@/components/ui';
import { computeMetrics } from '@/lib/metrics';
import { formatDuration, formatPercentage } from '@/lib/formatters';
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

  if (!isOpen || !session) return null;

  // Compute canonical derived metrics
  const metrics = computeMetrics({
    correct: session.correctQuestions ?? 0,
    wrong: session.wrongQuestions ?? 0,
    skipped: session.skippedQuestions ?? 0,
    target: session.targetQuestions ?? null,
    durationMinutes: session.durationMinutes,
  });

  const isTimeOnly =
    (session.correctQuestions == null && session.wrongQuestions == null) ||
    metrics.attempted === 0;

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-md animate-in fade-in duration-standard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-detail-title"
        className="w-full max-w-md sm:max-w-lg bg-surface/90 backdrop-blur-2xl border-l border-white/[0.08] h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-standard"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/[0.06] bg-surface-muted/20">
          <div className="space-y-1.5 pr-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                Session Audit Detail
              </span>
              <span className="text-border">/</span>
              <span className="font-numeric text-xs text-text-muted">{session.studyDate}</span>
            </div>
            <h2 id="session-detail-title" className="text-xl font-bold text-text-primary">
              {session.subject?.name ?? 'General Study'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {session.exam?.name ? (
                <Badge variant="primary" size="sm">
                  {session.exam.name}
                </Badge>
              ) : (
                <Badge variant="outline" size="sm" className="text-text-muted">
                  No Exam Stream
                </Badge>
              )}
              {isTimeOnly && (
                <Badge variant="outline" size="sm" className="bg-[#5C7C89]/20 text-white border-[#5C7C89]/35">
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
          {/* Core Analytical Metrics Grid */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary" />
              Canonical Performance Metrics
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {/* Duration */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-b from-[#1F4959]/30 to-[#011425]/60 backdrop-blur-md border border-white/[0.08] shadow-[inset_0_1px_1px_rgba(255,255,255,0.12)]">
                <div className="text-[10px] uppercase font-semibold text-text-muted flex items-center gap-1">
                  <Clock className="w-3 h-3 text-primary" />
                  Duration
                </div>
                <div className="font-numeric text-lg font-bold text-text-primary mt-1 tracking-tight">
                  {formatDuration(session.durationMinutes)}
                </div>
              </div>

              {/* Accuracy */}
              <div className="p-3.5 rounded-xl bg-surface-muted/40 backdrop-blur-sm border border-white/[0.06]">
                <div className="text-[10px] uppercase font-semibold text-text-muted flex items-center gap-1">
                  <Award className="w-3 h-3 text-emerald-400" />
                  Accuracy
                </div>
                <div className="font-numeric text-lg font-bold mt-1 tracking-tight">
                  {metrics.accuracy !== null ? (
                    <span
                      className={
                        metrics.accuracy >= 75
                          ? 'text-emerald-400'
                          : metrics.accuracy >= 50
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }
                    >
                      {formatPercentage(metrics.accuracy)}
                    </span>
                  ) : (
                    <span className="text-text-muted font-sans font-normal">—</span>
                  )}
                </div>
              </div>

              {/* Attempted */}
              <div className="p-3.5 rounded-xl bg-surface-muted/40 backdrop-blur-sm border border-white/[0.06]">
                <div className="text-[10px] uppercase font-semibold text-text-muted flex items-center gap-1">
                  <Target className="w-3 h-3 text-indigo-400" />
                  Attempted
                </div>
                <div className="font-numeric text-lg font-bold text-text-primary mt-1 tracking-tight">
                  {metrics.attempted}
                </div>
              </div>

              {/* Questions Per Hour */}
              <div className="p-3.5 rounded-xl bg-surface-muted/40 backdrop-blur-sm border border-white/[0.06]">
                <div className="text-[10px] uppercase font-semibold text-text-muted">
                  Questions / Hr
                </div>
                <div className="font-numeric text-lg font-bold text-text-primary mt-1 tracking-tight">
                  {metrics.questionsPerHour !== null ? `${metrics.questionsPerHour}/h` : '—'}
                </div>
              </div>

              {/* Correct Questions Per Hour */}
              <div className="p-3.5 rounded-xl bg-surface-muted/40 backdrop-blur-sm border border-white/[0.06]">
                <div className="text-[10px] uppercase font-semibold text-text-muted">
                  Correct / Hr
                </div>
                <div className="font-numeric text-lg font-bold text-text-primary mt-1 tracking-tight">
                  {metrics.correctQuestionsPerHour !== null
                    ? `${metrics.correctQuestionsPerHour}/h`
                    : '—'}
                </div>
              </div>

              {/* Target Completion */}
              <div className="p-3.5 rounded-xl bg-surface-muted/40 backdrop-blur-sm border border-white/[0.06]">
                <div className="text-[10px] uppercase font-semibold text-text-muted flex items-center gap-1">
                  <Percent className="w-3 h-3 text-teal-400" />
                  Target Met
                </div>
                <div className="font-numeric text-lg font-bold text-text-primary mt-1 tracking-tight">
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
              <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-primary" />
                Raw Question Outcomes
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 shadow-2xs">
                  <div className="text-[10px] uppercase font-semibold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Correct
                  </div>
                  <div className="font-numeric text-xl font-bold text-emerald-400 mt-0.5 tracking-tight">
                    {session.correctQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 shadow-2xs">
                  <div className="text-[10px] uppercase font-semibold text-rose-400 flex items-center gap-1">
                    <XCircle className="w-3 h-3" />
                    Wrong
                  </div>
                  <div className="font-numeric text-xl font-bold text-rose-400 mt-0.5 tracking-tight">
                    {session.wrongQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-500/10 border border-slate-500/20 shadow-2xs">
                  <div className="text-[10px] uppercase font-semibold text-text-muted flex items-center gap-1">
                    <SkipForward className="w-3 h-3" />
                    Skipped
                  </div>
                  <div className="font-numeric text-xl font-bold text-text-muted mt-0.5 tracking-tight">
                    {session.skippedQuestions ?? 0}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-surface-muted/50 border border-white/[0.06] shadow-2xs">
                  <div className="text-[10px] uppercase font-semibold text-text-muted">Target</div>
                  <div className="font-numeric text-xl font-bold text-text-primary mt-0.5 tracking-tight">
                    {session.targetQuestions ?? '—'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Notes Section */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" />
              Session Notes
            </h3>
            <div className="p-3.5 rounded-lg bg-surface-muted/40 border border-border/70 text-text-secondary text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
              {session.notes?.trim() ? (
                session.notes
              ) : (
                <span className="italic text-text-muted">No notes recorded for this session.</span>
              )}
            </div>
          </div>

          {/* Metadata Section */}
          <div className="pt-2 border-t border-white/[0.06] space-y-1 text-[11px] text-text-muted font-numeric">
            <div>Session ID: {session.id}</div>
            <div>Recorded: {new Date(session.createdAt).toLocaleString()}</div>
            {session.updatedAt && session.updatedAt !== session.createdAt && (
              <div>Last Updated: {new Date(session.updatedAt).toLocaleString()}</div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-4 border-t border-white/[0.06] bg-surface-muted/20 backdrop-blur-md">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(session.id)}
            className="text-text-muted hover:text-danger text-xs"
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
              onClick={() => onEdit(session)}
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
