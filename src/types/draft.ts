/**
 * QTracker Study Session Draft Domain Types
 *
 * ARCHITECTURAL RULE:
 * A StudySessionDraft is a local, device-resident, unfinished form snapshot
 * stored in SQLite (`session_drafts`). It is NOT a canonical StudySession and
 * must NEVER be counted in Dashboard, Analytics, or History until explicitly saved.
 */

import type { ActivityBlock, StudyActivityType } from './index';

export interface StudySessionDraft {
  id: string;
  userId: string;
  studyDate: string;
  subjectId: string;
  examId: string | null;
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  durationMinutes: number;
  targetQuestions: number | null;
  correctQuestions: number | null;
  wrongQuestions: number | null;
  skippedQuestions: number | null;
  notes: string;
  status: 'draft';
  createdAt: string;
  updatedAt: string;
}

export type StudySessionDraftInput = {
  id?: string;
  userId?: string;
  studyDate: string;
  subjectId: string;
  examId?: string | null;
  activityType?: StudyActivityType;
  activityLabel?: string | null;
  activityBlocks?: ActivityBlock[];
  durationMinutes: number;
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
  notes?: string;
};
