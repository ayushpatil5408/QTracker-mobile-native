import React from 'react';
import { Card, CardContent } from '@/components/ui';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import type { HistorySummaryData } from '../types';
import { Clock, BookOpen, Target, Zap, Calendar, Award } from 'lucide-react';

interface HistorySummaryStripProps {
  summary: HistorySummaryData;
  totalUnfilteredCount: number;
}

export const HistorySummaryStrip: React.FC<HistorySummaryStripProps> = ({
  summary,
  totalUnfilteredCount,
}) => {
  const isFiltered = summary.totalSessions !== totalUnfilteredCount;

  return (
    <Card variant="glass">
      <CardContent className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 divide-y sm:divide-y-0 lg:divide-x divide-white/[0.06]">
        {/* Total Sessions */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-2xs">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Sessions
            </div>
            <div className="font-numeric text-lg font-bold text-text-primary tracking-tight flex items-baseline gap-1">
              {summary.totalSessions}
              {isFiltered && (
                <span className="text-[11px] font-normal text-text-muted font-sans">
                  / {totalUnfilteredCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Study Time */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Study Time
            </div>
            <div className="font-numeric text-lg font-bold text-text-primary tracking-tight">
              {formatDuration(summary.totalStudyMinutes)}
            </div>
          </div>
        </div>

        {/* Active Study Days */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-2xs">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Active Days
            </div>
            <div className="font-numeric text-lg font-bold text-text-primary tracking-tight">
              {summary.activeStudyDays}
            </div>
          </div>
        </div>

        {/* Questions Attempted */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-2xs">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Attempted
            </div>
            <div className="font-numeric text-lg font-bold text-text-primary tracking-tight">
              {summary.totalAttempted}
              <span className="text-[11px] text-text-muted font-normal ml-1 font-sans">
                ({summary.totalCorrect}C / {summary.totalWrong}W)
              </span>
            </div>
          </div>
        </div>

        {/* Weighted Accuracy */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-2xs">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Weighted Accuracy
            </div>
            <div className="font-numeric text-lg font-bold tracking-tight">
              {summary.weightedAccuracy !== null ? (
                <span
                  className={
                    summary.weightedAccuracy >= 75
                      ? 'text-emerald-400'
                      : summary.weightedAccuracy >= 50
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }
                >
                  {formatPercentage(summary.weightedAccuracy)}
                </span>
              ) : (
                <span className="text-text-muted text-sm font-sans font-normal">— (N/A)</span>
              )}
            </div>
          </div>
        </div>

        {/* Velocity */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20 shadow-2xs">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-semibold tracking-wider text-text-muted">
              Pacing Velocity
            </div>
            <div className="font-numeric text-lg font-bold text-text-primary tracking-tight">
              {summary.questionsPerHour !== null ? (
                <span>
                  {summary.questionsPerHour}
                  <span className="text-[11px] font-normal text-text-muted font-sans ml-0.5">
                    q/hr
                  </span>
                </span>
              ) : (
                <span className="text-text-muted text-sm font-sans font-normal">—</span>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
