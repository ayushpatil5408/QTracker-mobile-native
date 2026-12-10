import type {
  ActivityPurpose,
  StudyActivityType,
  StudySessionWithRelations,
} from '@/types';
import {
  PURPOSE_TO_LEGACY_TYPE,
  resolveSessionBlocks,
} from './activityBlocks';

export interface StudyActivityMeta {
  id: StudyActivityType;
  label: string;
  shortLabel: string;
  accentColor: string;
  badgeClass: string;
  questionFocused: boolean;
}

export const STUDY_ACTIVITIES: readonly StudyActivityMeta[] = [
  {
    id: 'question_solving',
    label: 'Question Solving / MCQs',
    shortLabel: 'MCQs',
    accentColor: '#38BDF8',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
    questionFocused: true,
  },
  {
    id: 'video_lecture',
    label: 'Video Lectures',
    shortLabel: 'Videos',
    accentColor: '#A78BFA',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    questionFocused: false,
  },
  {
    id: 'note_making',
    label: 'Note Making',
    shortLabel: 'Notes',
    accentColor: '#34D399',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    questionFocused: false,
  },
  {
    id: 'revision',
    label: 'Revision',
    shortLabel: 'Revision',
    accentColor: '#FBBF24',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    questionFocused: false,
  },
  {
    id: 'reading',
    label: 'Reading / Textbook',
    shortLabel: 'Reading',
    accentColor: '#60A5FA',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-400/30',
    questionFocused: false,
  },
  {
    id: 'mock_test',
    label: 'Mock Test',
    shortLabel: 'Mock Test',
    accentColor: '#F472B6',
    badgeClass: 'bg-pink-500/15 text-pink-300 border-pink-400/30',
    questionFocused: true,
  },
  {
    id: 'other',
    label: 'Other Study',
    shortLabel: 'Other',
    accentColor: '#94A3B8',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
    questionFocused: false,
  },
];

export function getActivityMeta(
  type?: StudyActivityType | null,
  customLabel?: string | null
): StudyActivityMeta & { displayLabel: string } {
  const found =
    STUDY_ACTIVITIES.find((a) => a.id === type) ?? STUDY_ACTIVITIES[0]!;
  const cleanCustom = customLabel?.trim();
  return {
    ...found,
    displayLabel:
      found.id === 'other' && cleanCustom ? cleanCustom : found.label,
  };
}

export interface ActivityBreakdownItem {
  purpose: ActivityPurpose;
  activityType: StudyActivityType;
  label: string;
  shortLabel: string;
  accentColor: string;
  badgeClass: string;
  totalMinutes: number;
  sessionCount: number;
  sharePercent: number;
}

const LEGACY_TYPE_TO_PURPOSE: Record<StudyActivityType, ActivityPurpose> = {
  question_solving: 'mcq',
  mock_test: 'mcq',
  video_lecture: 'video',
  note_making: 'notes',
  revision: 'revision',
  reading: 'custom',
  other: 'custom',
};

export function buildActivityBreakdown(
  sessions: readonly StudySessionWithRelations[]
): ActivityBreakdownItem[] {
  if (sessions.length === 0) return [];

  const totals = new Map<
    StudyActivityType,
    { minutes: number; sessionKeys: Set<string> }
  >();
  let grandTotalMinutes = 0;

  for (let idx = 0; idx < sessions.length; idx += 1) {
    const s = sessions[idx]!;
    const sessionKey = s.id || `idx-${idx}`;
    const blocks = resolveSessionBlocks(s);

    for (const block of blocks) {
      const mins = Math.max(0, Math.round(block.minutes));
      const type = PURPOSE_TO_LEGACY_TYPE[block.purpose];
      const current = totals.get(type) ?? {
        minutes: 0,
        sessionKeys: new Set<string>(),
      };
      current.minutes += mins;
      current.sessionKeys.add(sessionKey);
      totals.set(type, current);
      grandTotalMinutes += mins;
    }
  }

  return STUDY_ACTIVITIES.filter((meta) => totals.has(meta.id))
    .map((meta) => {
      const entry = totals.get(meta.id)!;
      return {
        purpose: LEGACY_TYPE_TO_PURPOSE[meta.id],
        activityType: meta.id,
        label: meta.label,
        shortLabel: meta.shortLabel,
        accentColor: meta.accentColor,
        badgeClass: meta.badgeClass,
        totalMinutes: entry.minutes,
        sessionCount: entry.sessionKeys.size,
        sharePercent:
          grandTotalMinutes > 0
            ? Math.round((entry.minutes / grandTotalMinutes) * 1000) / 10
            : 0,
      };
    })
    .sort((a, b) => b.totalMinutes - a.totalMinutes);
}
