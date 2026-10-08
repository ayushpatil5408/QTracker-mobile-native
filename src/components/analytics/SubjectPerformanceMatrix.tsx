import React from 'react';
import type { SubjectPerformance } from '@/types';
import { formatDuration } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui';

export interface SubjectPerformanceMatrixProps {
  subjects: SubjectPerformance[];
  className?: string;
}

export const SubjectPerformanceMatrix: React.FC<SubjectPerformanceMatrixProps> = ({
  subjects,
  className,
}) => {
  if (subjects.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-text-muted">
        No subject performance data available for this selection.
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border/80 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              <th className="py-2.5 px-3">Subject</th>
              <th className="py-2.5 px-3">Effort Share</th>
              <th className="py-2.5 px-3">Study Time</th>
              <th className="py-2.5 px-3">Sessions</th>
              <th className="py-2.5 px-3">Questions (C / W)</th>
              <th className="py-2.5 px-3 text-right">Accuracy</th>
              <th className="py-2.5 px-3 text-right">Velocity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {subjects.map((sub) => (
              <tr
                key={sub.subjectId}
                className="hover:bg-surface-elevated/40 transition-colors duration-fast"
              >
                <td className="py-3 px-3 font-medium text-text-primary">
                  {sub.subjectName}
                </td>

                <td className="py-3 px-3 w-36">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-text-muted">
                      <span>{sub.effortSharePercent}%</span>
                    </div>
                    <div className="h-2 w-full bg-[#011425]/80 rounded-full overflow-hidden p-0.5 border border-white/10 shadow-[inset_0_1px_2px_rgba(1,20,37,0.8)]">
                      <div
                        style={{ width: `${sub.effortSharePercent}%` }}
                        className="h-full bg-gradient-to-r from-[#1F4959] to-[#5C7C89] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
                      />
                    </div>
                  </div>
                </td>

                <td className="py-3 px-3 font-mono font-medium text-emerald-400">
                  {formatDuration(sub.studyMinutes)}
                </td>

                <td className="py-3 px-3 font-mono text-text-secondary">
                  {sub.sessionCount}
                </td>

                <td className="py-3 px-3 font-mono text-text-secondary">
                  {sub.attempted > 0 ? (
                    <span>
                      {sub.attempted}{' '}
                      <span className="text-[10px] text-text-muted">
                        ({sub.correct}/{sub.wrong})
                      </span>
                    </span>
                  ) : (
                    <span className="text-text-muted">Time Only</span>
                  )}
                </td>

                <td className="py-3 px-3 text-right font-mono">
                  {sub.accuracy !== null ? (
                    <Badge
                      variant={
                        sub.accuracy >= 75
                          ? 'primary'
                          : sub.accuracy >= 50
                          ? 'outline'
                          : 'danger'
                      }
                      size="sm"
                      className="font-mono"
                    >
                      {sub.accuracy}%
                    </Badge>
                  ) : (
                    <span className="text-text-muted">N/A</span>
                  )}
                </td>

                <td className="py-3 px-3 text-right font-mono text-accent">
                  {sub.questionsPerHour !== null ? `${sub.questionsPerHour}/hr` : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
