import type { DatabaseAdapter, SqlParam } from '@/db/adapter';
import type {
  Exam,
  EntityStatus,
  CreateExamInput,
  UpdateExamInput,
} from '@/types';
import { generateUuid } from '@/lib/uuid';
import { LOCAL_USER_ID, type ExamRepository } from '../types';

interface ExamRow {
  id: string;
  name: string;
  status: EntityStatus;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

function mapExam(row: ExamRow): Exam {
  return {
    id: row.id,
    userId: LOCAL_USER_ID,
    name: row.name,
    status: row.status,
    targetDate: row.target_date,
    createdAt: row.created_at,
  };
}

export class SqliteExamRepository implements ExamRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async list(status?: EntityStatus): Promise<Exam[]> {
    const params: SqlParam[] = [];
    let sql =
      'SELECT id, name, status, target_date, created_at, updated_at FROM exams';
    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY LOWER(name) ASC';
    const rows = await this.db.query<ExamRow>(sql, params);
    return rows.map(mapExam);
  }

  async getById(id: string): Promise<Exam | null> {
    const rows = await this.db.query<ExamRow>(
      'SELECT id, name, status, target_date, created_at, updated_at FROM exams WHERE id = ?',
      [id]
    );
    return rows[0] ? mapExam(rows[0]) : null;
  }

  async create(input: CreateExamInput): Promise<Exam> {
    const id = generateUuid();
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO exams (id, name, status, target_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.status ?? 'active',
        input.targetDate ?? null,
        now,
        now,
      ]
    );
    const created = await this.getById(id);
    if (!created) throw new Error('Failed to create exam.');
    return created;
  }

  async update(id: string, input: UpdateExamInput): Promise<Exam> {
    const sets: string[] = [];
    const params: SqlParam[] = [];

    if (input.name !== undefined) {
      sets.push('name = ?');
      params.push(input.name.trim());
    }
    if (input.status !== undefined) {
      sets.push('status = ?');
      params.push(input.status);
    }
    if (input.targetDate !== undefined) {
      sets.push('target_date = ?');
      params.push(input.targetDate);
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      params.push(new Date().toISOString());
      params.push(id);
      await this.db.execute(
        `UPDATE exams SET ${sets.join(', ')} WHERE id = ?`,
        params
      );
    }

    const updated = await this.getById(id);
    if (!updated) throw new Error('Exam not found.');
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.execute('DELETE FROM exams WHERE id = ?', [id]);
  }

  async countSessions(id: string): Promise<number> {
    const rows = await this.db.query<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM study_sessions WHERE exam_id = ?',
      [id]
    );
    return rows[0]?.cnt ?? 0;
  }
}
