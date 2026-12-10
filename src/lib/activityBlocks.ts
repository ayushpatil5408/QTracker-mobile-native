import { generateUuid } from '@/lib/uuid';
import type {
  ActivityBlock,
  ActivityPurpose,
  StudyActivityType,
} from '@/types';

export const MAX_ACTIVITY_BLOCKS = 10;
export const MAX_CUSTOM_LABEL_LENGTH = 40;

const VALID_PURPOSES: ReadonlySet<string> = new Set<ActivityPurpose>([
  'mcq',
  'video',
  'notes',
  'revision',
  'custom',
]);

export interface QuestionCountFlags {
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
}

export function hasAnyQuestionCounts(counts?: QuestionCountFlags): boolean {
  if (!counts) return false;
  return (
    counts.targetQuestions != null ||
    counts.correctQuestions != null ||
    counts.wrongQuestions != null ||
    counts.skippedQuestions != null
  );
}

export function hasMcqBlock(blocks?: readonly ActivityBlock[] | null): boolean {
  if (!blocks || blocks.length === 0) return false;
  return blocks.some((b) => b.purpose === 'mcq');
}

export function sumBlockMinutes(blocks: readonly ActivityBlock[]): number {
  return blocks.reduce((acc, b) => acc + Math.round(b.minutes), 0);
}

export function getMcqBlockMinutes(blocks?: readonly ActivityBlock[] | null): number {
  if (!blocks || blocks.length === 0) return 0;
  return blocks
    .filter((b) => b.purpose === 'mcq')
    .reduce((acc, b) => acc + Math.round(b.minutes), 0);
}

/**
 * Validates activity blocks and question-count compatibility.
 * Returns null if valid, or a user-facing error message.
 */
export function validateActivityBlocks(
  blocks: readonly ActivityBlock[],
  questionCounts?: QuestionCountFlags
): string | null {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return 'At least one activity block is required.';
  }
  if (blocks.length > MAX_ACTIVITY_BLOCKS) {
    return `A session cannot have more than ${MAX_ACTIVITY_BLOCKS} activity blocks.`;
  }

  for (const block of blocks) {
    if (!VALID_PURPOSES.has(block.purpose)) {
      return `Invalid activity purpose: ${String(block.purpose)}.`;
    }
    if (
      typeof block.minutes !== 'number' ||
      !Number.isFinite(block.minutes) ||
      Math.round(block.minutes) <= 0
    ) {
      return 'Each activity block must have duration greater than zero minutes.';
    }
    if (block.purpose === 'custom') {
      const label = block.customLabel?.trim() ?? '';
      if (!label) {
        return 'Custom activity blocks require a label.';
      }
      if (label.length > MAX_CUSTOM_LABEL_LENGTH) {
        return `Custom activity label cannot exceed ${MAX_CUSTOM_LABEL_LENGTH} characters.`;
      }
    }
  }

  if (hasAnyQuestionCounts(questionCounts) && !hasMcqBlock(blocks)) {
    return 'Question counts can only be recorded when at least one MCQ block is present.';
  }

  return null;
}

/**
 * Normalizes blocks (trims customLabel, rounds minutes, ensures id).
 */
export function normalizeActivityBlocks(
  blocks: readonly ActivityBlock[]
): ActivityBlock[] {
  return blocks.map((b) => ({
    id: b.id?.trim() || generateUuid(),
    purpose: b.purpose,
    ...(b.purpose === 'custom'
      ? { customLabel: (b.customLabel ?? '').trim().slice(0, MAX_CUSTOM_LABEL_LENGTH) }
      : {}),
    minutes: Math.round(b.minutes),
  }));
}

/**
 * Keeps legacy activity_type and activity_label columns in sync with activity_blocks
 * by selecting the largest-duration block (ties broken by first appearance).
 */
export function syncLegacyActivityFromBlocks(
  blocks: readonly ActivityBlock[]
): { activityType: StudyActivityType; activityLabel: string | null } {
  if (blocks.length === 0) {
    return { activityType: 'question_solving', activityLabel: null };
  }

  let largest = blocks[0]!;
  for (let i = 1; i < blocks.length; i += 1) {
    const candidate = blocks[i]!;
    if (candidate.minutes > largest.minutes) {
      largest = candidate;
    }
  }

  switch (largest.purpose) {
    case 'mcq':
      return { activityType: 'question_solving', activityLabel: null };
    case 'video':
      return { activityType: 'video_lecture', activityLabel: null };
    case 'notes':
      return { activityType: 'note_making', activityLabel: null };
    case 'revision':
      return { activityType: 'revision', activityLabel: null };
    case 'custom':
      return {
        activityType: 'other',
        activityLabel: largest.customLabel?.trim() || null,
      };
  }
}

/**
 * Converts legacy single-activity columns + question counts into a 1-element ActivityBlock[].
 * Used by Migration v3 and for backward-compatible service callers omitting activityBlocks.
 */
export function legacyToBlocks(input: {
  durationMinutes: number;
  activityType?: string | null;
  activityLabel?: string | null;
  hasQuestionCounts?: boolean;
  blockId?: string;
}): ActivityBlock[] {
  const minutes = Math.max(0, Math.round(input.durationMinutes));
  const id = input.blockId || generateUuid();
  const type = input.activityType ?? 'question_solving';

  if (
    input.hasQuestionCounts ||
    type === 'question_solving' ||
    type === 'mock_test'
  ) {
    return [{ id, purpose: 'mcq', minutes }];
  }
  if (type === 'video_lecture') {
    return [{ id, purpose: 'video', minutes }];
  }
  if (type === 'note_making') {
    return [{ id, purpose: 'notes', minutes }];
  }
  if (type === 'revision') {
    return [{ id, purpose: 'revision', minutes }];
  }

  const fallbackLabel =
    input.activityLabel?.trim() ||
    (type && type !== 'other' ? type : 'Custom Study');

  return [
    {
      id,
      purpose: 'custom',
      customLabel: fallbackLabel.slice(0, MAX_CUSTOM_LABEL_LENGTH),
      minutes,
    },
  ];
}

export function parseActivityBlocksJson(
  raw: string | null | undefined,
  options?: { allowIncomplete?: boolean }
): ActivityBlock[] | undefined {
  if (!raw) return undefined;
  const allowIncomplete = options?.allowIncomplete ?? false;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return undefined;
    for (const item of parsed) {
      const minutes = (item as { minutes?: unknown }).minutes;
      const validMinutes =
        typeof minutes === 'number' &&
        Number.isFinite(minutes) &&
        (allowIncomplete ? minutes >= 0 : minutes > 0);
      if (
        !item ||
        typeof item !== 'object' ||
        !VALID_PURPOSES.has((item as { purpose?: string }).purpose ?? '') ||
        !validMinutes
      ) {
        return undefined;
      }
    }
    return parsed as ActivityBlock[];
  } catch {
    return undefined;
  }
}

export interface SessionBlockSource {
  id?: string;
  activityBlocks?: ActivityBlock[];
  durationMinutes: number;
  activityType?: string | null;
  activityLabel?: string | null;
  targetQuestions?: number | null;
  correctQuestions?: number | null;
  wrongQuestions?: number | null;
  skippedQuestions?: number | null;
}

/**
 * Resolves a session's ActivityBlock[] — returning stored blocks if present,
 * or deriving them from legacy fields so old rows/backups/fixtures always work.
 */
export function resolveSessionBlocks(session: SessionBlockSource): ActivityBlock[] {
  if (session.activityBlocks && session.activityBlocks.length > 0) {
    return session.activityBlocks;
  }
  return legacyToBlocks({
    durationMinutes: session.durationMinutes,
    activityType: session.activityType,
    activityLabel: session.activityLabel,
    hasQuestionCounts: hasAnyQuestionCounts(session),
    blockId: session.id ? `resolved-${session.id}` : undefined,
  });
}

export function getSessionMcqMinutes(session: SessionBlockSource): number {
  return getMcqBlockMinutes(resolveSessionBlocks(session));
}

export function isQuestionSession(session: SessionBlockSource): boolean {
  return getSessionMcqMinutes(session) > 0 || hasAnyQuestionCounts(session);
}

export function sessionHasActivityPurpose(
  session: SessionBlockSource,
  purpose: ActivityPurpose
): boolean {
  return resolveSessionBlocks(session).some((b) => b.purpose === purpose);
}

export const PURPOSE_TO_LEGACY_TYPE: Record<ActivityPurpose, StudyActivityType> = {
  mcq: 'question_solving',
  video: 'video_lecture',
  notes: 'note_making',
  revision: 'revision',
  custom: 'other',
};
