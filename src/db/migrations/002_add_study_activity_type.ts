import type { Migration } from './types';

export const migration002AddStudyActivityType: Migration = {
  version: 2,
  name: '002_add_study_activity_type',
  async up(db) {
    await db.executeScript(`
      ALTER TABLE study_sessions
        ADD COLUMN activity_type TEXT NOT NULL DEFAULT 'question_solving';

      ALTER TABLE study_sessions
        ADD COLUMN activity_label TEXT;

      ALTER TABLE session_drafts
        ADD COLUMN activity_type TEXT NOT NULL DEFAULT 'question_solving';

      ALTER TABLE session_drafts
        ADD COLUMN activity_label TEXT;

      CREATE INDEX IF NOT EXISTS idx_study_sessions_activity_type
        ON study_sessions(activity_type);
    `);
  },
};
