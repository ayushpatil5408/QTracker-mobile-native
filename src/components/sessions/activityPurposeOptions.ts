import type { ActivityPurpose } from '@/types';

export interface ActivityPurposeOption {
  id: ActivityPurpose;
  label: string;
  shortLabel: string;
  cssVar: string;
}

export const ACTIVITY_PURPOSES: readonly ActivityPurposeOption[] = [
  {
    id: 'mcq',
    label: 'MCQ Practice',
    shortLabel: 'MCQ',
    cssVar: 'var(--activity-mcq)',
  },
  {
    id: 'video',
    label: 'Video Lectures',
    shortLabel: 'Video',
    cssVar: 'var(--activity-video)',
  },
  {
    id: 'notes',
    label: 'Note Making',
    shortLabel: 'Notes',
    cssVar: 'var(--activity-notes)',
  },
  {
    id: 'revision',
    label: 'Revision',
    shortLabel: 'Revision',
    cssVar: 'var(--activity-revision)',
  },
  {
    id: 'custom',
    label: 'Custom',
    shortLabel: 'Custom',
    cssVar: 'var(--activity-custom)',
  },
];

export function getPurposeOption(purpose: ActivityPurpose): ActivityPurposeOption {
  return ACTIVITY_PURPOSES.find((p) => p.id === purpose) ?? ACTIVITY_PURPOSES[0]!;
}
