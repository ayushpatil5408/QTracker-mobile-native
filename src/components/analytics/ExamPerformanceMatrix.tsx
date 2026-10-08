import React from 'react';
import type { ExamPerformance } from '@/types';
import { formatDuration } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui';

export interface ExamPerformanceMatrixProps {
  exams: ExamPerformance[];
  className?: string;
}

export const ExamPerformanceMatrix: React.FC<ExamPerformanceMatrixProps> = ({
  exams,
  className,
}) => {
  if (exams.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-text-muted">
        No exam stream performance data recorded for this selection.
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border/80 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              <th className="py-2.5 px-3">Exam Stream</th>
              <th className="py-2.5 px-3">Effort Share</th>
              <th className="py-2.5 px-3">Study Time</th>
              <th className="py-2.5 px-3">Sessions</th>
              <th className="py-2.5 px-3">Attempted</th>
              <th className="py-2.5 px-3 text-right">Accuracy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {exams.map((ex) => (
              <tr
                key={ex.examId ?? 'NO_EXAM'}
                className="hover:bg-surface-elevated/40 transition-colors duration-fast"
              >
                <td className="py-3 px-3 font-medium text-text-primary">
                  <div className="flex items-center gap-2">
                    <span>{ex.examName}</span>
                    {ex.examId === null && (
                      <Badge variant="outline" size="sm" className="text-[10px] py-0">
                        General Academic
                      </Badge>
                    )}
                  </div>
                </td>

                <td className="py-3 px-3 w-36">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono text-text-muted">
                      <span>{ex.effortSharePercent}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-surface-elevated rounded-full overflow-hidden">
                      <div
                        style={{ width: `${ex.effortSharePercent}%` }}
                        className={cn(
                          'h-full rounded-full',
                          ex.examId === null ? 'bg-text-secondary' : 'bg-primary'
                        )}
                      />
                    </div>
                  </div>
                </td>

                <td className="py-3 px-3 font-mono font-medium text-emerald-400">
                  {formatDuration(ex.studyMinutes)}
                </td>

                <td className="py-3 px-3 font-mono text-text-secondary">
                  {ex.sessionCount}
                </td>

                <td className="py-3 px-3 font-mono text-text-secondary">
                  {ex.attempted > 0 ? (
                    <span>{ex.attempted}</span>
                  ) : (
                    <span className="text-text-muted">Time Only</span>
                  )}
                </td>

                <td className="py-3 px-3 text-right font-mono">
                  {ex.accuracy !== null ? (
                    <Badge
                      variant={
                        ex.accuracy >= 75
                          ? 'primary'
                          : ex.accuracy >= 50
                          ? 'outline'
                          : 'danger'
                      }
                      size="sm"
                      className="font-mono"
                    >
                      {ex.accuracy}%
                    </Badge>
                  ) : (
                    <span className="text-text-muted">N/A</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
