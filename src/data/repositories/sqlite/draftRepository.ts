import type { DatabaseAdapter } from '@/db/adapter';
import type { ActivityBlock, StudyActivityType } from '@/types';
import type { StudySessionDraft } from '@/types/draft';
import { parseActivityBlocksJson } from '@/lib/activityBlocks';
import {
  LOCAL_USER_ID,
  type DraftRepository,
  type UpsertDraftInput,
} from '../types';

interface DraftRow {
  id: string;
  subject_id: string;
  exam_id: string | null;
  activity_type: StudyActivityType | null;
  activity_label: string | null;
  activity_blocks: string | null;
  study_date: string;
  duration_minutes: number;
  target_questions: number | null;
  correct_questions: number | null;
  wrong_questions: number | null;
  skipped_questions: number | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

function mapDraft(row: DraftRow): StudySessionDraft {
  const activityBlocks: ActivityBlock[] | undefined = parseActivityBlocksJson(
    row.activity_blocks,
    { allowIncomplete: true }
  );
  return {
    id: row.id,
    userId: LOCAL_USER_ID,
    subjectId: row.subject_id,
    examId: row.exam_id,
    activityType: row.activity_type ?? 'question_solving',
    activityLabel: row.activity_label ?? null,
    ...(activityBlocks ? { activityBlocks } : {}),
    studyDate: row.study_date,
    durationMinutes: row.duration_minutes,
    targetQuestions: row.target_questions,
    correctQuestions: row.correct_questions,
    wrongQuestions: row.wrong_questions,
    skippedQuestions: row.skipped_questions,
    notes: row.notes,
    status: 'draft',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteDraftRepository implements DraftRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async list(): Promise<StudySessionDraft[]> {
    const rows = await this.db.query<DraftRow>(
      'SELECT * FROM session_drafts ORDER BY updated_at DESC'
    );
    return rows.map(mapDraft);
  }

  async getById(id: string): Promise<StudySessionDraft | null> {
    const rows = await this.db.query<DraftRow>(
      'SELECT * FROM session_drafts WHERE id = ?',
      [id]
    );
    return rows[0] ? mapDraft(rows[0]) : null;
  }

  async getLatest(): Promise<StudySessionDraft | null> {
    const rows = await this.db.query<DraftRow>(
      'SELECT * FROM session_drafts ORDER BY updated_at DESC LIMIT 1'
    );
    return rows[0] ? mapDraft(rows[0]) : null;
  }

  async upsert(input: UpsertDraftInput): Promise<StudySessionDraft> {
    const now = new Date().toISOString();
    const existing = await this.getById(input.id);

    const blocksJson =
      input.activityBlocks && input.activityBlocks.length > 0
        ? JSON.stringify(input.activityBlocks)
        : null;

    if (existing) {
      await this.db.execute(
        `UPDATE session_drafts SET
          subject_id = ?,
          exam_id = ?,
          activity_type = ?,
          activity_label = ?,
          activity_blocks = ?,
          study_date = ?,
          duration_minutes = ?,
          target_questions = ?,
          correct_questions = ?,
          wrong_questions = ?,
          skipped_questions = ?,
          notes = ?,
          updated_at = ?
         WHERE id = ?`,
        [
          input.subjectId,
          input.examId,
          input.activityType ?? 'question_solving',
          input.activityLabel ?? null,
          blocksJson,
          input.studyDate,
          input.durationMinutes,
          input.targetQuestions,
          input.correctQuestions,
          input.wrongQuestions,
          input.skippedQuestions,
          input.notes,
          now,
          input.id,
        ]
      );
    } else {
      await this.db.execute(
        `INSERT INTO session_drafts (
          id, subject_id, exam_id, activity_type, activity_label, activity_blocks, study_date, duration_minutes,
          target_questions, correct_questions, wrong_questions, skipped_questions,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.id,
          input.subjectId,
          input.examId,
          input.activityType ?? 'question_solving',
          input.activityLabel ?? null,
          blocksJson,
          input.studyDate,
          input.durationMinutes,
          input.targetQuestions,
          input.correctQuestions,
          input.wrongQuestions,
          input.skippedQuestions,
          input.notes,
          input.createdAt ?? now,
          now,
        ]
      );
    }

    const saved = await this.getById(input.id);
    if (!saved) throw new Error('Failed to save session draft.');
    return saved;
  }

  async delete(id: string): Promise<void> {
    await this.db.execute('DELETE FROM session_drafts WHERE id = ?', [id]);
  }

  async clearAll(): Promise<void> {
    await this.db.execute('DELETE FROM session_drafts');
  }
}
