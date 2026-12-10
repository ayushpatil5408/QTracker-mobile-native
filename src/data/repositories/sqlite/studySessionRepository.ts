import type { DatabaseAdapter, SqlParam } from '@/db/adapter';
import type {
  StudySession,
  StudySessionWithRelations,
  SessionFilter,
  EntityStatus,
  CreateStudySessionInput,
  UpdateStudySessionInput,
  StudyActivityType,
  ActivityBlock,
} from '@/types';
import { generateUuid } from '@/lib/uuid';
import {
  legacyToBlocks,
  parseActivityBlocksJson,
} from '@/lib/activityBlocks';
import {
  LOCAL_USER_ID,
  type ListSessionsOptions,
  type StudySessionRepository,
} from '../types';

interface StudySessionJoinedRow {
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
  notes: string | null;
  created_at: string;
  updated_at: string;
  subject_name: string | null;
  subject_status: EntityStatus | null;
  exam_name: string | null;
  exam_status: EntityStatus | null;
  exam_target_date: string | null;
}

function mapSessionWithRelations(
  row: StudySessionJoinedRow
): StudySessionWithRelations {
  const parsedBlocks = parseActivityBlocksJson(row.activity_blocks);
  const hasCounts =
    row.target_questions != null ||
    row.correct_questions != null ||
    row.wrong_questions != null ||
    row.skipped_questions != null;
  const activityBlocks: ActivityBlock[] =
    parsedBlocks && parsedBlocks.length > 0
      ? parsedBlocks
      : legacyToBlocks({
          durationMinutes: row.duration_minutes,
          activityType: row.activity_type,
          activityLabel: row.activity_label,
          hasQuestionCounts: hasCounts,
          blockId: `fallback-${row.id}`,
        });

  return {
    id: row.id,
    userId: LOCAL_USER_ID,
    subjectId: row.subject_id,
    examId: row.exam_id,
    activityType: row.activity_type ?? 'question_solving',
    activityLabel: row.activity_label ?? null,
    activityBlocks,
    studyDate: row.study_date,
    durationMinutes: row.duration_minutes,
    targetQuestions: row.target_questions,
    correctQuestions: row.correct_questions,
    wrongQuestions: row.wrong_questions,
    skippedQuestions: row.skipped_questions,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    subject: row.subject_name
      ? {
          id: row.subject_id,
          name: row.subject_name,
          status: row.subject_status ?? 'active',
        }
      : null,
    exam:
      row.exam_id && row.exam_name
        ? {
            id: row.exam_id,
            name: row.exam_name,
            status: row.exam_status ?? 'active',
            targetDate: row.exam_target_date,
          }
        : null,
  };
}

function buildFilterWhere(filters?: SessionFilter): {
  whereClause: string;
  params: SqlParam[];
} {
  const conditions: string[] = [];
  const params: SqlParam[] = [];

  if (filters?.subjectId) {
    conditions.push('ss.subject_id = ?');
    params.push(filters.subjectId);
  }
  if (filters?.examId !== undefined) {
    if (filters.examId === null) {
      conditions.push('ss.exam_id IS NULL');
    } else {
      conditions.push('ss.exam_id = ?');
      params.push(filters.examId);
    }
  }
  if (filters?.startDate) {
    conditions.push('ss.study_date >= ?');
    params.push(filters.startDate);
  }
  if (filters?.endDate) {
    conditions.push('ss.study_date <= ?');
    params.push(filters.endDate);
  }

  return {
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

const BASE_SELECT = `
  SELECT
    ss.id,
    ss.subject_id,
    ss.exam_id,
    ss.activity_type,
    ss.activity_label,
    ss.activity_blocks,
    ss.study_date,
    ss.duration_minutes,
    ss.target_questions,
    ss.correct_questions,
    ss.wrong_questions,
    ss.skipped_questions,
    ss.notes,
    ss.created_at,
    ss.updated_at,
    s.name AS subject_name,
    s.status AS subject_status,
    e.name AS exam_name,
    e.status AS exam_status,
    e.target_date AS exam_target_date
  FROM study_sessions ss
  LEFT JOIN subjects s ON s.id = ss.subject_id
  LEFT JOIN exams e ON e.id = ss.exam_id
`;

export class SqliteStudySessionRepository implements StudySessionRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async list(options?: ListSessionsOptions): Promise<StudySessionWithRelations[]> {
    const { whereClause, params } = buildFilterWhere(options?.filters);
    let sql = `${BASE_SELECT} ${whereClause} ORDER BY ss.study_date DESC, ss.created_at DESC`;

    if (options?.limit !== undefined) {
      sql += ' LIMIT ?';
      params.push(options.limit);
      if (options.offset !== undefined) {
        sql += ' OFFSET ?';
        params.push(options.offset);
      }
    }

    const rows = await this.db.query<StudySessionJoinedRow>(sql, params);
    return rows.map(mapSessionWithRelations);
  }

  async getById(id: string): Promise<StudySessionWithRelations | null> {
    const rows = await this.db.query<StudySessionJoinedRow>(
      `${BASE_SELECT} WHERE ss.id = ?`,
      [id]
    );
    return rows[0] ? mapSessionWithRelations(rows[0]) : null;
  }

  async create(input: CreateStudySessionInput): Promise<StudySession> {
    const id = generateUuid();
    const now = new Date().toISOString();

    const blocksJson =
      input.activityBlocks && input.activityBlocks.length > 0
        ? JSON.stringify(input.activityBlocks)
        : null;

    await this.db.execute(
      `INSERT INTO study_sessions (
        id, subject_id, exam_id, activity_type, activity_label, activity_blocks, study_date, duration_minutes,
        target_questions, correct_questions, wrong_questions, skipped_questions,
        notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.subjectId,
        input.examId ?? null,
        input.activityType ?? 'question_solving',
        input.activityLabel ?? null,
        blocksJson,
        input.studyDate,
        input.durationMinutes,
        input.targetQuestions ?? null,
        input.correctQuestions ?? null,
        input.wrongQuestions ?? null,
        input.skippedQuestions ?? null,
        input.notes ?? null,
        now,
        now,
      ]
    );

    const created = await this.getById(id);
    if (!created) throw new Error('Failed to create study session.');
    return created;
  }

  async update(id: string, input: UpdateStudySessionInput): Promise<StudySession> {
    const sets: string[] = [];
    const params: SqlParam[] = [];

    if (input.subjectId !== undefined) {
      sets.push('subject_id = ?');
      params.push(input.subjectId);
    }
    if (input.examId !== undefined) {
      sets.push('exam_id = ?');
      params.push(input.examId);
    }
    if (input.activityType !== undefined) {
      sets.push('activity_type = ?');
      params.push(input.activityType);
    }
    if (input.activityLabel !== undefined) {
      sets.push('activity_label = ?');
      params.push(input.activityLabel);
    }
    if (input.activityBlocks !== undefined) {
      sets.push('activity_blocks = ?');
      params.push(JSON.stringify(input.activityBlocks));
    }
    if (input.studyDate !== undefined) {
      sets.push('study_date = ?');
      params.push(input.studyDate);
    }
    if (input.durationMinutes !== undefined) {
      sets.push('duration_minutes = ?');
      params.push(input.durationMinutes);
    }
    if (input.targetQuestions !== undefined) {
      sets.push('target_questions = ?');
      params.push(input.targetQuestions);
    }
    if (input.correctQuestions !== undefined) {
      sets.push('correct_questions = ?');
      params.push(input.correctQuestions);
    }
    if (input.wrongQuestions !== undefined) {
      sets.push('wrong_questions = ?');
      params.push(input.wrongQuestions);
    }
    if (input.skippedQuestions !== undefined) {
      sets.push('skipped_questions = ?');
      params.push(input.skippedQuestions);
    }
    if (input.notes !== undefined) {
      sets.push('notes = ?');
      params.push(input.notes);
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      params.push(new Date().toISOString());
      params.push(id);
      await this.db.execute(
        `UPDATE study_sessions SET ${sets.join(', ')} WHERE id = ?`,
        params
      );
    }

    const updated = await this.getById(id);
    if (!updated) throw new Error('Study session not found.');
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.execute('DELETE FROM study_sessions WHERE id = ?', [id]);
  }

  async count(filters?: SessionFilter): Promise<number> {
    const { whereClause, params } = buildFilterWhere(filters);
    const rows = await this.db.query<{ cnt: number }>(
      `SELECT COUNT(*) AS cnt FROM study_sessions ss ${whereClause}`,
      params
    );
    return rows[0]?.cnt ?? 0;
  }
}
