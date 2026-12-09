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
import { formatDuration } from '@/lib/formatters';
import type { StudySessionWithRelations } from '@/types';

interface ActivityBreakdownCardProps {
  sessions: readonly StudySessionWithRelations[];
  title?: string;
  description?: string;
}

export const ActivityBreakdownCard: React.FC<ActivityBreakdownCardProps> = ({
  sessions,
  title = 'Study Time by Purpose',
  description = 'Combined effort across MCQs, video lectures, note-making, and revision',
}) => {
  const breakdown = useMemo(() => buildActivityBreakdown(sessions), [sessions]);
  const totalMinutes = useMemo(
    () => sessions.reduce((acc, s) => acc + s.durationMinutes, 0),
    [sessions]
  );

  return (
    <Card variant="glass">
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-b from-[#1F4959] to-[#011425] text-white border border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_4px_10px_rgba(1,20,37,0.5)]">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
        <Badge variant="outline" size="sm" className="font-numeric shrink-0">
          {formatDuration(totalMinutes)}
        </Badge>
      </CardHeader>

      <CardContent>
        {breakdown.length === 0 ? (
          <p className="text-xs text-text-muted py-4 text-center">
            No study sessions recorded in this period yet.
          </p>
        ) : (
          <div className="space-y-3">
            {breakdown.map((item) => (
              <div key={item.activityType} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.accentColor }}
                    />
                    <span className="font-medium text-text-primary truncate">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-text-muted font-numeric">
                      ({item.sessionCount})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-numeric">
                    <span className="font-semibold text-text-primary">
                      {formatDuration(item.totalMinutes)}
                    </span>
                    <span className="text-[11px] text-text-muted w-11 text-right">
                      {item.sharePercent.toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-[#011425]/70 border border-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(4, item.sharePercent))}%`,
                      backgroundColor: item.accentColor,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
