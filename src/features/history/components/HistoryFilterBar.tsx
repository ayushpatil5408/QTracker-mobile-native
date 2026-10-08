import React from 'react';
import { Card, CardContent, Input, Select, Button, Badge } from '@/components/ui';
import type { Subject, Exam } from '@/types';
import type { HistoryFilters, HistoryDateRange, SessionCharacteristic } from '../types';
import { Search, X, Calendar, SlidersHorizontal, RotateCcw } from 'lucide-react';

interface HistoryFilterBarProps {
  filters: HistoryFilters;
  onChange: (filters: HistoryFilters) => void;
  onReset: () => void;
  subjects: Subject[];
  exams: Exam[];
}

export const HistoryFilterBar: React.FC<HistoryFilterBarProps> = ({
  filters,
  onChange,
  onReset,
  subjects,
  exams,
}) => {
  const isCustomDate = filters.dateRange === 'custom';

  // Check if any filter is different from default
  const hasActiveFilters =
    filters.dateRange !== 'all_time' ||
    filters.subjectId !== 'all' ||
    filters.examId !== 'all' ||
    filters.characteristic !== 'all' ||
    filters.searchQuery.trim().length > 0;

  const handleDateRangeChange = (range: HistoryDateRange) => {
    onChange({
      ...filters,
      dateRange: range,
    });
  };

  const handleSubjectChange = (subjectId: string) => {
    onChange({
      ...filters,
      subjectId,
    });
  };

  const handleExamChange = (examId: string) => {
    onChange({
      ...filters,
      examId,
    });
  };

  const handleCharacteristicChange = (characteristic: SessionCharacteristic) => {
    onChange({
      ...filters,
      characteristic,
    });
  };

  const handleSearchChange = (searchQuery: string) => {
    onChange({
      ...filters,
      searchQuery,
    });
  };

  const subjectOptions = [
    { value: 'all', label: 'All Subjects' },
    ...subjects.map((s) => ({ value: s.id, label: s.name })),
  ];

  const examOptions = [
    { value: 'all', label: 'All Exam Streams (Including General)' },
    { value: 'no_exam', label: 'No Exam (General Academic Work)' },
    ...exams.map((e) => ({ value: e.id, label: e.name })),
  ];

  const characteristicOptions: { value: SessionCharacteristic; label: string }[] = [
    { value: 'all', label: 'All Session Types' },
    { value: 'time_only', label: 'Study Time Only' },
    { value: 'has_questions', label: 'Has Question Activity' },
    { value: 'has_target', label: 'Has Question Target' },
    { value: 'has_accuracy', label: 'Has Accuracy Data' },
  ];

  // Helper labels for active pills
  const activeSubjectName = subjects.find((s) => s.id === filters.subjectId)?.name;
  const activeExamName =
    filters.examId === 'no_exam'
      ? 'No Exam'
      : exams.find((e) => e.id === filters.examId)?.name;

  return (
    <Card variant="glass">
      <CardContent className="p-4 space-y-3">
        {/* Top Controls: Search + Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
          {/* Search Input */}
          <Input
            placeholder="Search notes or topics..."
            value={filters.searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            leftAddon={<Search className="w-4 h-4 text-text-muted" />}
            rightAddon={
              filters.searchQuery ? (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="text-text-muted hover:text-text-primary p-0.5"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : undefined
            }
          />

          {/* Subject Dropdown */}
          <Select
            value={filters.subjectId}
            onChange={(e) => handleSubjectChange(e.target.value)}
            options={subjectOptions}
            aria-label="Filter by subject"
          />

          {/* Exam Dropdown */}
          <Select
            value={filters.examId}
            onChange={(e) => handleExamChange(e.target.value)}
            options={examOptions}
            aria-label="Filter by exam stream"
          />

          {/* Session Characteristics Dropdown */}
          <Select
            value={filters.characteristic}
            onChange={(e) => handleCharacteristicChange(e.target.value as SessionCharacteristic)}
            options={characteristicOptions}
            aria-label="Filter by session characteristics"
          />
        </div>

        {/* Date Range Selector Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-text-muted uppercase tracking-wider mr-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              Range:
            </span>
            {(
              [
                { id: 'all_time', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((range) => {
              const active = filters.dateRange === range.id;
              return (
                <button
                  key={range.id}
                  type="button"
                  onClick={() => handleDateRangeChange(range.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-full transition-all backdrop-blur-md ${
                    active
                      ? 'bg-primary/20 text-primary border border-primary/40 font-semibold shadow-xs shadow-primary/10'
                      : 'bg-surface-muted/40 hover:bg-surface-muted text-text-secondary hover:text-text-primary border border-white/[0.06]'
                  }`}
                >
                  {range.label}
                </button>
              );
            })}
          </div>

          {/* Reset Action */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="text-xs text-text-muted hover:text-danger h-7 px-2.5"
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Clear filters
            </Button>
          )}
        </div>

        {/* Custom Date Pickers (visible only when dateRange === 'custom') */}
        {isCustomDate && (
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-md bg-surface-muted/40 border border-border/70 animate-in fade-in duration-standard">
            <span className="text-xs font-medium text-text-muted">From:</span>
            <Input
              type="date"
              value={filters.customStartDate}
              onChange={(e) =>
                onChange({ ...filters, customStartDate: e.target.value })
              }
              className="w-auto text-xs py-1 h-8 font-mono"
            />
            <span className="text-xs font-medium text-text-muted">To:</span>
            <Input
              type="date"
              value={filters.customEndDate}
              onChange={(e) =>
                onChange({ ...filters, customEndDate: e.target.value })
              }
              className="w-auto text-xs py-1 h-8 font-mono"
            />
          </div>
        )}

        {/* Active Filter Pills Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-text-muted flex items-center gap-1 mr-1">
              <SlidersHorizontal className="w-3 h-3 text-text-muted" />
              Active Filters:
            </span>

            {/* Date Pill */}
            {filters.dateRange !== 'all_time' && (
              <Badge variant="outline" size="sm" className="bg-surface-muted/50 gap-1.5 pl-2">
                <span>
                  Date:{' '}
                  {filters.dateRange === 'today'
                    ? 'Today'
                    : filters.dateRange === '7d'
                      ? 'Last 7 Days'
                      : filters.dateRange === '30d'
                        ? 'Last 30 Days'
                        : `${filters.customStartDate || '...'} → ${filters.customEndDate || '...'}`}
                </span>
                <button
                  type="button"
                  onClick={() => handleDateRangeChange('all_time')}
                  aria-label="Remove date filter"
                  className="hover:text-text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            )}

            {/* Subject Pill */}
            {filters.subjectId !== 'all' && (
              <Badge variant="outline" size="sm" className="bg-surface-muted/50 gap-1.5 pl-2">
                <span>Subject: {activeSubjectName || filters.subjectId}</span>
                <button
                  type="button"
                  onClick={() => handleSubjectChange('all')}
                  aria-label="Remove subject filter"
                  className="hover:text-text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            )}

            {/* Exam Pill */}
            {filters.examId !== 'all' && (
              <Badge variant="outline" size="sm" className="bg-surface-muted/50 gap-1.5 pl-2">
                <span>Exam: {activeExamName || filters.examId}</span>
                <button
                  type="button"
                  onClick={() => handleExamChange('all')}
                  aria-label="Remove exam filter"
                  className="hover:text-text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            )}

            {/* Characteristic Pill */}
            {filters.characteristic !== 'all' && (
              <Badge variant="outline" size="sm" className="bg-surface-muted/50 gap-1.5 pl-2">
                <span>
                  Type:{' '}
                  {filters.characteristic === 'time_only'
                    ? 'Study Time Only'
                    : filters.characteristic === 'has_questions'
                      ? 'Has Questions'
                      : filters.characteristic === 'has_target'
                        ? 'Has Target'
                        : 'Has Accuracy'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCharacteristicChange('all')}
                  aria-label="Remove characteristic filter"
                  className="hover:text-text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            )}

            {/* Search Pill */}
            {filters.searchQuery.trim() && (
              <Badge variant="outline" size="sm" className="bg-surface-muted/50 gap-1.5 pl-2">
                <span>Search: "{filters.searchQuery}"</span>
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  aria-label="Remove search filter"
                  className="hover:text-text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
