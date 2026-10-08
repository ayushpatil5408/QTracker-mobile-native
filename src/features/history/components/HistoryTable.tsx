import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Badge, Button } from '@/components/ui';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import { calculateAccuracy, calculateAttempted } from '@/lib/metrics';
import { ROUTES } from '@/lib/constants';
import type { StudySessionWithRelations } from '@/types';
import type { HistorySortConfig, HistorySortField } from '../types';
import {
  History,
  Eye,
  Edit2,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  FilterX,
} from 'lucide-react';

interface HistoryTableProps {
  sessions: StudySessionWithRelations[];
  totalUnfilteredCount: number;
  isLoading: boolean;
  sort: HistorySortConfig;
  onSortChange: (sort: HistorySortConfig) => void;
  onSelectSession: (session: StudySessionWithRelations) => void;
  onEditSession: (session: StudySessionWithRelations) => void;
  onDeleteSession: (sessionId: string) => void;
  onResetFilters: () => void;
  deletingId: string | null;
}

export const HistoryTable: React.FC<HistoryTableProps> = ({
  sessions,
  totalUnfilteredCount,
  isLoading,
  sort,
  onSortChange,
  onSelectSession,
  onEditSession,
  onDeleteSession,
  onResetFilters,
  deletingId,
}) => {
  const handleHeaderSort = (field: HistorySortField) => {
    if (sort.field === field) {
      // Toggle direction
      onSortChange({
        field,
        direction: sort.direction === 'asc' ? 'desc' : 'asc',
      });
    } else {
      // Default to descending for new field
      onSortChange({
        field,
        direction: 'desc',
      });
    }
  };

  const renderSortIcon = (field: HistorySortField) => {
    if (sort.field !== field) {
      return <ArrowUpDown className="w-3 h-3 text-text-muted/60 ml-1 inline opacity-0 group-hover:opacity-100 transition-opacity" />;
    }
    return sort.direction === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-primary ml-1 inline" />
    ) : (
      <ArrowDown className="w-3 h-3 text-primary ml-1 inline" />
    );
  };

  return (
    <Card variant="glass">
      <CardHeader className="pb-3 border-b border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary shrink-0 shadow-2xs">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle className="text-base sm:text-lg">Recorded Activity Ledger</CardTitle>
                <Badge variant="outline" size="sm" className="font-numeric">
                  {isLoading && <Loader2 className="w-3 h-3 animate-spin mr-1.5 inline text-primary" />}
                  {sessions.length} {sessions.length === 1 ? 'Record' : 'Records'}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Deterministic order with analytical sorting and complete drill-down audit
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Empty States */}
        {sessions.length === 0 ? (
          totalUnfilteredCount === 0 ? (
            /* Case 1: Initial Empty State (Zero sessions recorded in database) */
            <div className="p-8 sm:p-12">
              <EmptyState
                icon={<History className="w-8 h-8 stroke-[1.5] text-primary" />}
                title="No study history yet."
                description="Your logged study sessions will be preserved in this permanent ledger with full drill-down audit, in-place corrections, and performance metric calculation."
                action={
                  <Link to={ROUTES.LOG_SESSION}>
                    <Button variant="primary" size="sm">
                      Record First Session
                    </Button>
                  </Link>
                }
                compact={true}
                className="border-none bg-transparent my-0"
              />
            </div>
          ) : (
            /* Case 2: Filtered Empty State (Sessions exist, but current filters yielded 0) */
            <div className="p-8 sm:p-12 text-center space-y-3">
              <div className="inline-flex p-3 rounded-full bg-surface-muted/80 text-text-muted border border-border/60">
                <FilterX className="w-6 h-6 stroke-[1.5]" />
              </div>
              <h3 className="text-base font-semibold text-text-primary">
                No sessions match the current filters.
              </h3>
              <p className="text-xs text-text-secondary max-w-sm mx-auto leading-relaxed">
                Adjust or clear your active date, subject, exam, or characteristic filters to inspect matching historical records.
              </p>
              <div className="pt-2">
                <Button variant="outline" size="sm" onClick={onResetFilters} className="text-xs">
                  Clear All Filters
                </Button>
              </div>
            </div>
          )
        ) : (
          /* Desktop & Tablet Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-muted/30 backdrop-blur-sm border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wider text-text-muted select-none">
                <tr>
                  <th
                    className="px-5 py-3 font-semibold cursor-pointer hover:text-text-primary transition-colors group"
                    onClick={() => handleHeaderSort('date')}
                    title="Sort by date"
                  >
                    <span className="inline-flex items-center">
                      Date {renderSortIcon('date')}
                    </span>
                  </th>
                  <th className="px-5 py-3 font-semibold">Subject</th>
                  <th className="px-5 py-3 font-semibold">Exam Stream</th>
                  <th
                    className="px-5 py-3 font-semibold cursor-pointer hover:text-text-primary transition-colors group"
                    onClick={() => handleHeaderSort('duration')}
                    title="Sort by duration"
                  >
                    <span className="inline-flex items-center">
                      Duration {renderSortIcon('duration')}
                    </span>
                  </th>
                  <th
                    className="px-5 py-3 font-semibold cursor-pointer hover:text-text-primary transition-colors group"
                    onClick={() => handleHeaderSort('attempted')}
                    title="Sort by attempted questions"
                  >
                    <span className="inline-flex items-center">
                      Questions {renderSortIcon('attempted')}
                    </span>
                  </th>
                  <th
                    className="px-5 py-3 font-semibold cursor-pointer hover:text-text-primary transition-colors group"
                    onClick={() => handleHeaderSort('accuracy')}
                    title="Sort by accuracy"
                  >
                    <span className="inline-flex items-center">
                      Accuracy {renderSortIcon('accuracy')}
                    </span>
                  </th>
                  <th className="px-5 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {sessions.map((session) => {
                  const correct = session.correctQuestions ?? 0;
                  const wrong = session.wrongQuestions ?? 0;
                  const skipped = session.skippedQuestions ?? 0;
                  const attempted = calculateAttempted(correct, wrong);
                  const accuracy = calculateAccuracy(correct, attempted);

                  const isTimeOnly =
                    (session.correctQuestions == null && session.wrongQuestions == null) ||
                    attempted === 0;

                  return (
                    <tr
                      key={session.id}
                      className="hover:bg-white/[0.03] transition-colors group cursor-pointer"
                      onClick={() => onSelectSession(session)}
                    >
                      {/* Date */}
                      <td className="px-5 py-3.5 font-numeric text-text-primary whitespace-nowrap">
                        {session.studyDate}
                      </td>

                      {/* Subject */}
                      <td className="px-5 py-3.5 font-medium text-text-primary whitespace-nowrap">
                        {session.subject?.name ?? 'General'}
                      </td>

                      {/* Exam Stream */}
                      <td className="px-5 py-3.5 text-text-secondary whitespace-nowrap">
                        {session.exam?.name ? (
                          <Badge variant="primary" size="sm">
                            {session.exam.name}
                          </Badge>
                        ) : (
                          <span className="text-text-muted text-[11px]">No Exam</span>
                        )}
                      </td>

                      {/* Duration */}
                      <td className="px-5 py-3.5 font-numeric text-text-primary whitespace-nowrap">
                        {formatDuration(session.durationMinutes)}
                      </td>

                      {/* Questions */}
                      <td className="px-5 py-3.5 text-text-secondary whitespace-nowrap">
                        {!isTimeOnly ? (
                          <span className="font-numeric">
                            {attempted} att.{' '}
                            <span className="text-text-muted font-sans text-[11px]">
                              ({correct}C / {wrong}W{skipped > 0 ? ` / ${skipped}S` : ''})
                            </span>
                          </span>
                        ) : (
                          <span className="text-text-muted italic">Time Only</span>
                        )}
                      </td>

                      {/* Accuracy */}
                      <td className="px-5 py-3.5 font-numeric font-semibold whitespace-nowrap">
                        {accuracy !== null ? (
                          <span
                            className={
                              accuracy >= 75
                                ? 'text-emerald-400'
                                : accuracy >= 50
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }
                          >
                            {formatPercentage(accuracy)}
                          </span>
                        ) : (
                          <span className="text-text-muted font-normal font-sans">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-text-muted hover:text-primary"
                            onClick={() => onSelectSession(session)}
                            title="Inspect session details"
                            aria-label={`Inspect session on ${session.studyDate}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-text-muted hover:text-primary"
                            onClick={() => onEditSession(session)}
                            title="Edit session"
                            aria-label={`Edit session on ${session.studyDate}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-text-muted hover:text-danger"
                            onClick={() => onDeleteSession(session.id)}
                            disabled={deletingId === session.id}
                            title="Delete session"
                            aria-label={`Delete session on ${session.studyDate}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
