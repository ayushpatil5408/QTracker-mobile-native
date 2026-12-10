import { legacyToBlocks } from '@/lib/activityBlocks';
import type { Migration } from './types';

interface TableInfoRow {
  name: string;
}

interface LegacySessionRow {
  id: string;
  duration_minutes: number;
  activity_type: string | null;
  activity_label: string | null;
  target_questions: number | null;
  correct_questions: number | null;
  wrong_questions: number | null;
  skipped_questions: number | null;
}

interface LegacyDraftRow {
  id: string;
  duration_minutes: number;
  activity_type: string | null;
  activity_label: string | null;
  target_questions: number | null;
  correct_questions: number | null;
  wrong_questions: number | null;
  skipped_questions: number | null;
}

export const migration003AddActivityBlocks: Migration = {
  version: 3,
  name: '003_add_activity_blocks',
  async up(db) {
    const sessionCols = await db.query<TableInfoRow>(
      'PRAGMA table_info(study_sessions)'
    );
    if (!sessionCols.some((c) => c.name === 'activity_blocks')) {
      await db.execute(
        'ALTER TABLE study_sessions ADD COLUMN activity_blocks TEXT'
      );
    }

    const draftCols = await db.query<TableInfoRow>(
      'PRAGMA table_info(session_drafts)'
    );
    if (!draftCols.some((c) => c.name === 'activity_blocks')) {
      await db.execute(
        'ALTER TABLE session_drafts ADD COLUMN activity_blocks TEXT'
      );
    }

    const legacySessions = await db.query<LegacySessionRow>(
      `SELECT id, duration_minutes, activity_type, activity_label,
              target_questions, correct_questions, wrong_questions, skipped_questions
       FROM study_sessions
       WHERE activity_blocks IS NULL`
    );

    for (const row of legacySessions) {
      const hasQuestionCounts =
        row.target_questions != null ||
        row.correct_questions != null ||
        row.wrong_questions != null ||
        row.skipped_questions != null;

      const blocks = legacyToBlocks({
        durationMinutes: row.duration_minutes,
        activityType: row.activity_type,
        activityLabel: row.activity_label,
        hasQuestionCounts,
        blockId: `mig-${row.id}`,
      });

      await db.execute(
        'UPDATE study_sessions SET activity_blocks = ? WHERE id = ?',
        [JSON.stringify(blocks), row.id]
      );
    }

    const legacyDrafts = await db.query<LegacyDraftRow>(
      `SELECT id, duration_minutes, activity_type, activity_label,
              target_questions, correct_questions, wrong_questions, skipped_questions
       FROM session_drafts
       WHERE activity_blocks IS NULL AND duration_minutes > 0`
    );

    for (const row of legacyDrafts) {
      const hasQuestionCounts =
        row.target_questions != null ||
        row.correct_questions != null ||
        row.wrong_questions != null ||
        row.skipped_questions != null;

      const blocks = legacyToBlocks({
        durationMinutes: row.duration_minutes,
        activityType: row.activity_type,
        activityLabel: row.activity_label,
        hasQuestionCounts,
        blockId: `mig-draft-${row.id}`,
      });

      await db.execute(
        'UPDATE session_drafts SET activity_blocks = ? WHERE id = ?',
        [JSON.stringify(blocks), row.id]
      );
    }
  },
};
