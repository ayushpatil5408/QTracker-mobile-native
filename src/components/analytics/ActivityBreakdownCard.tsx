import React, { useMemo } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
} from '@/components/ui';
import { Clock } from 'lucide-react';
import { buildActivityBreakdown } from '@/lib/activityBreakdown';
import { getPurposeOption } from '@/components/sessions/activityPurposeOptions';
import { formatDuration } from '@/lib/formatters';
import type { StudySessionWithRelations } from '@/types';

interface ActivityBreakdownCardProps {
  sessions: readonly StudySessionWithRelations[];
  title?: string;
  description?: string;
}

export const ActivityBreakdownCard: React.FC<ActivityBreakdownCardProps> = ({
  sessions,
  title = 'Study Time by Activity',
  description = 'Combined effort across MCQs, video lectures, note-making, revision, and custom blocks',
}) => {
  const breakdown = useMemo(() => buildActivityBreakdown(sessions), [sessions]);
  const totalMinutes = useMemo(
    () => breakdown.reduce((acc, item) => acc + item.totalMinutes, 0),
    [breakdown]
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-control bg-surface-2 text-ink border border-line">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
        <Badge variant="outline" size="sm" className="font-mono shrink-0">
          {formatDuration(totalMinutes)}
        </Badge>
      </CardHeader>

      <CardContent>
        {breakdown.length === 0 ? (
          <p className="text-xs text-ink-muted-aa py-4 text-center">
            No study sessions recorded in this period yet.
          </p>
        ) : (
          <div className="space-y-4">
            {/* Segmented Summary Bar */}
            <div className="h-2.5 w-full rounded-pill bg-canvas border border-line overflow-hidden flex gap-0.5">
              {breakdown.map((item) => {
                const opt = getPurposeOption(item.purpose);
                return (
                  <div
                    key={item.purpose}
                    style={{
                      width: `${Math.max(2, item.sharePercent)}%`,
                      backgroundColor: opt.cssVar,
                    }}
                    className="h-full transition-opacity duration-standard"
                    title={`${opt.label}: ${formatDuration(item.totalMinutes)} (${item.sharePercent.toFixed(0)}%)`}
                  />
                );
              })}
            </div>

            {/* Per-Purpose List */}
            <div className="space-y-3">
              {breakdown.map((item) => {
                const opt = getPurposeOption(item.purpose);
                return (
                  <div key={item.purpose} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: opt.cssVar }}
                        />
                        <span className="font-medium text-ink truncate">
                          {opt.label}
                        </span>
                        <span className="text-[11px] text-ink-muted-aa font-mono">
                          ({item.sessionCount})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono num">
                        <span className="font-semibold text-ink">
                          {formatDuration(item.totalMinutes)}
                        </span>
                        <span className="text-[11px] text-ink-muted-aa w-11 text-right">
                          {item.sharePercent.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-pill bg-surface-2 border border-line-subtle overflow-hidden">
                      <div
                        className="h-full rounded-pill transition-opacity duration-standard"
                        style={{
                          width: `${Math.min(100, Math.max(4, item.sharePercent))}%`,
                          backgroundColor: opt.cssVar,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
