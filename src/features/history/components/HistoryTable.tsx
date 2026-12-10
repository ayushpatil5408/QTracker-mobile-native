import React from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
} from '@/components/ui';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ActivityPurposeBadge } from '@/components/sessions/ActivityPurposeBadge';
import { formatDuration, formatPercentage } from '@/lib/formatters';
import { calculateAccuracy, calculateAttempted } from '@/lib/metrics';
import { isQuestionSession, resolveSessionBlocks } from '@/lib/activityBlocks';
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
      onSortChange({
        field,
        direction: sort.direction === 'asc' ? 'desc' : 'asc',
      });
    } else {
      onSortChange({
        field,
        direction: 'desc',
      });
    }
  };

  const renderSortIcon = (field: HistorySortField) => {
    if (sort.field !== field) {
      return (
        <ArrowUpDown className="w-3 h-3 text-ink-muted-aa/60 ml-1 inline opacity-0 group-hover:opacity-100 transition-opacity" />
      );
    }
    return sort.direction === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-signal-text ml-1 inline" />
    ) : (
      <ArrowDown className="w-3 h-3 text-signal-text ml-1 inline" />
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-line">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-control bg-surface-2 border border-line text-ink shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <CardTitle className="text-base sm:text-lg">
                  Recorded Activity Ledger
                </CardTitle>
                <Badge variant="outline" size="sm" className="font-mono">
                  {isLoading && (
                    <Loader2 className="w-3 h-3 animate-spin mr-1.5 inline text-ink" />
                  )}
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
        {sessions.length === 0 ? (
          totalUnfilteredCount === 0 ? (
            <div className="p-8 sm:p-12">
              <EmptyState
                icon={<History className="w-8 h-8 stroke-[1.5] text-ink" />}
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
            <div className="p-8 sm:p-12 text-center space-y-3">
              <div className="inline-flex p-3 rounded-full bg-surface-2 text-ink-muted-aa border border-line">
                <FilterX className="w-6 h-6 stroke-[1.5]" />
              </div>
              <h3 className="text-base font-semibold text-ink">
                No sessions match the current filters.
              </h3>
              <p className="text-xs text-ink-muted-aa max-w-sm mx-auto leading-relaxed">
                Adjust or clear your active date, subject, exam, purpose, or characteristic
                filters to inspect matching historical records.
              </p>
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onResetFilters}
                  className="text-xs"
                >
                  Clear All Filters
                </Button>
              </div>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-2 border-b border-line label-micro text-ink-muted-aa select-none">
                <tr>
                  <th
                    className="px-5 py-3 cursor-pointer hover:text-ink transition-colors group"
                    onClick={() => handleHeaderSort('date')}
                    title="Sort by date"
                  >
                    <span className="inline-flex items-center">
                      Date {renderSortIcon('date')}
                    </span>
                  </th>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-5 py-3">Exam Stream</th>
                  <th className="px-5 py-3">Purpose</th>
                  <th
                    className="px-5 py-3 cursor-pointer hover:text-ink transition-colors group"
                    onClick={() => handleHeaderSort('duration')}
                    title="Sort by duration"
                  >
                    <span className="inline-flex items-center">
                      Duration {renderSortIcon('duration')}
                    </span>
                  </th>
                  <th
                    className="px-5 py-3 cursor-pointer hover:text-ink transition-colors group"
                    onClick={() => handleHeaderSort('attempted')}
                    title="Sort by attempted questions"
                  >
                    <span className="inline-flex items-center">
                      Questions {renderSortIcon('attempted')}
                    </span>
                  </th>
                  <th
                    className="px-5 py-3 cursor-pointer hover:text-ink transition-colors group"
                    onClick={() => handleHeaderSort('accuracy')}
                    title="Sort by accuracy"
                  >
                    <span className="inline-flex items-center">
                      Accuracy {renderSortIcon('accuracy')}
                    </span>
                  </th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sessions.map((session) => {
                  const blocks = resolveSessionBlocks(session);
                  const hasMcq = isQuestionSession(session);
                  const correct = session.correctQuestions ?? 0;
                  const wrong = session.wrongQuestions ?? 0;
                  const skipped = session.skippedQuestions ?? 0;
                  const attempted = calculateAttempted(correct, wrong);
                  const accuracy = hasMcq ? calculateAccuracy(correct, attempted) : null;

                  const isTimeOnly =
                    !hasMcq ||
                    (session.correctQuestions == null && session.wrongQuestions == null) ||
                    attempted === 0;

                  return (
                    <tr
                      key={session.id}
                      className="hover:bg-surface-2/60 transition-colors group cursor-pointer"
                      onClick={() => onSelectSession(session)}
                    >
                      <td className="px-5 py-3.5 font-mono text-ink whitespace-nowrap">
                        {session.studyDate}
                      </td>

                      <td
                        title={session.subject?.name ?? 'General'}
                        className="px-5 py-3.5 font-medium text-ink max-w-[200px] truncate whitespace-nowrap"
                      >
                        {session.subject?.name ?? 'General'}
                      </td>

                      <td className="px-5 py-3.5 text-ink-secondary whitespace-nowrap">
                        {session.exam?.name ? (
                          <Badge variant="outline" size="sm" className="max-w-[160px] truncate">
                            {session.exam.name}
                          </Badge>
                        ) : (
                          <span className="text-ink-muted-aa text-[11px]">No Exam</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 max-w-[240px]">
                        <div className="flex flex-wrap gap-1">
                          {blocks.map((block) => (
                            <ActivityPurposeBadge
                              key={block.id}
                              purpose={block.purpose}
                              customLabel={block.customLabel}
                              compact={true}
                            />
                          ))}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-mono text-ink num whitespace-nowrap">
                        {formatDuration(session.durationMinutes)}
                      </td>

                      <td className="px-5 py-3.5 text-ink-secondary whitespace-nowrap">
                        {!isTimeOnly ? (
                          <span className="font-mono num">
                            {attempted} att.{' '}
                            <span className="text-ink-muted-aa text-[11px]">
                              ({correct}C / {wrong}W{skipped > 0 ? ` / ${skipped}S` : ''})
                            </span>
                          </span>
                        ) : (
                          <span className="text-ink-muted-aa italic">Time Only</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 font-mono font-semibold num whitespace-nowrap">
                        {accuracy !== null ? (
                          <span
                            className={
                              accuracy >= 75
                                ? 'text-data-correct'
                                : accuracy >= 50
                                  ? 'text-data-skipped'
                                  : 'text-signal-text'
                            }
                          >
                            {formatPercentage(accuracy)}
                          </span>
                        ) : (
                          <span className="text-ink-muted-aa font-normal">N/A</span>
                        )}
                      </td>

                      <td
                        className="px-5 py-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-ink-muted-aa hover:text-ink"
                            onClick={() => onSelectSession(session)}
                            title="Inspect session details"
                            aria-label={`Inspect session on ${session.studyDate}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-ink-muted-aa hover:text-ink"
                            onClick={() => onEditSession(session)}
                            title="Edit session"
                            aria-label={`Edit session on ${session.studyDate}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-ink-muted-aa hover:text-signal-text"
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
