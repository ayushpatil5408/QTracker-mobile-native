import type { ActivityPurpose } from '@/types';

export type HistoryDateRange = 'all_time' | 'today' | '7d' | '30d' | 'custom';

export type SessionCharacteristic =
  | 'all'
  | 'time_only'
  | 'has_questions'
  | 'has_target'
  | 'has_accuracy';

export type HistorySortField = 'date' | 'duration' | 'accuracy' | 'attempted';

export type HistorySortDirection = 'asc' | 'desc';

export interface HistoryFilters {
  dateRange: HistoryDateRange;
  customStartDate: string;
  customEndDate: string;
  subjectId: string; // 'all' or subject ID
  examId: string; // 'all' | 'no_exam' | exam ID
  characteristic: SessionCharacteristic;
  activityPurpose?: ActivityPurpose | 'all';
  searchQuery: string;
}

export interface HistorySortConfig {
  field: HistorySortField;
  direction: HistorySortDirection;
}

export interface HistorySummaryData {
  totalSessions: number;
  totalStudyMinutes: number;
  activeStudyDays: number;
  totalAttempted: number;
  totalCorrect: number;
  totalWrong: number;
  totalSkipped: number;
  weightedAccuracy: number | null;
  questionsPerHour: number | null;
}
