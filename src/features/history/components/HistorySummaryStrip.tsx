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
    <Card>
      <CardContent className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 divide-y sm:divide-y-0 lg:divide-x divide-line">
        {/* Total Sessions */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0">
          <div className="p-2.5 rounded-control bg-surface-2 text-ink border border-line">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Sessions</div>
            <div className="font-dot text-lg text-ink num flex items-baseline gap-1">
              {summary.totalSessions}
              {isFiltered && (
                <span className="text-[11px] font-mono font-normal text-ink-muted-aa">
                  / {totalUnfilteredCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Study Time */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-control bg-surface-2 text-ink border border-line">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Study Time</div>
            <div className="font-dot text-lg text-ink num">
              {formatDuration(summary.totalStudyMinutes)}
            </div>
          </div>
        </div>

        {/* Active Study Days */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-control bg-surface-2 text-ink border border-line">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Active Days</div>
            <div className="font-dot text-lg text-ink num">
              {summary.activeStudyDays}
            </div>
          </div>
        </div>

        {/* Questions Attempted */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-control bg-surface-2 text-ink border border-line">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Attempted</div>
            <div className="font-dot text-lg text-ink num">
              {summary.totalAttempted}
              <span className="text-[11px] text-ink-muted-aa font-mono font-normal ml-1">
                ({summary.totalCorrect}C / {summary.totalWrong}W)
              </span>
            </div>
          </div>
        </div>

        {/* Weighted Accuracy */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-control bg-surface-2 text-data-correct border border-line">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Weighted Accuracy</div>
            <div className="font-dot text-lg num">
              {summary.weightedAccuracy !== null ? (
                <span
                  className={
                    summary.weightedAccuracy >= 75
                      ? 'text-data-correct'
                      : summary.weightedAccuracy >= 50
                        ? 'text-data-skipped'
                        : 'text-signal-text'
                  }
                >
                  {formatPercentage(summary.weightedAccuracy)}
                </span>
              ) : (
                <span className="text-ink-muted-aa">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Pacing Velocity */}
        <div className="flex items-center gap-3 pt-2 sm:pt-0 lg:pl-3">
          <div className="p-2.5 rounded-control bg-surface-2 text-ink border border-line">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="label-micro text-ink-muted-aa">Pacing Velocity</div>
            <div className="font-dot text-lg text-ink num">
              {summary.questionsPerHour !== null
                ? `${summary.questionsPerHour}/h`
                : '—'}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
