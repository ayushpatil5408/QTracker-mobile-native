import type { DatabaseAdapter, SqlParam } from '@/db/adapter';
import type {
  Subject,
  EntityStatus,
  CreateSubjectInput,
  UpdateSubjectInput,
} from '@/types';
import { generateUuid } from '@/lib/uuid';
import { LOCAL_USER_ID, type SubjectRepository } from '../types';

interface SubjectRow {
  id: string;
  name: string;
  status: EntityStatus;
  color: string | null;
  icon: string | null;
  created_at: string;
  updated_at: string;
}

function mapSubject(row: SubjectRow): Subject {
  return {
    id: row.id,
    userId: LOCAL_USER_ID,
    name: row.name,
    status: row.status,
    color: row.color,
    icon: row.icon,
    createdAt: row.created_at,
  };
}

export class SqliteSubjectRepository implements SubjectRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async list(status?: EntityStatus): Promise<Subject[]> {
    const params: SqlParam[] = [];
    let sql =
      'SELECT id, name, status, color, icon, created_at, updated_at FROM subjects';
    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY LOWER(name) ASC';
    const rows = await this.db.query<SubjectRow>(sql, params);
    return rows.map(mapSubject);
  }

  async getById(id: string): Promise<Subject | null> {
    const rows = await this.db.query<SubjectRow>(
      'SELECT id, name, status, color, icon, created_at, updated_at FROM subjects WHERE id = ?',
      [id]
    );
    return rows[0] ? mapSubject(rows[0]) : null;
  }

  async create(
    input: CreateSubjectInput & { color?: string | null; icon?: string | null }
  ): Promise<Subject> {
    const id = generateUuid();
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO subjects (id, name, status, color, icon, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.status ?? 'active',
        input.color ?? null,
        input.icon ?? null,
        now,
        now,
      ]
    );
    const created = await this.getById(id);
    if (!created) throw new Error('Failed to create subject.');
    return created;
  }

  async update(
    id: string,
    input: UpdateSubjectInput & { color?: string | null; icon?: string | null }
  ): Promise<Subject> {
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
    if (input.color !== undefined) {
      sets.push('color = ?');
      params.push(input.color);
    }
    if (input.icon !== undefined) {
      sets.push('icon = ?');
      params.push(input.icon);
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      params.push(new Date().toISOString());
      params.push(id);
      await this.db.execute(
        `UPDATE subjects SET ${sets.join(', ')} WHERE id = ?`,
        params
      );
    }

    const updated = await this.getById(id);
    if (!updated) throw new Error('Subject not found.');
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.execute('DELETE FROM subjects WHERE id = ?', [id]);
  }

  async countSessions(id: string): Promise<number> {
    const rows = await this.db.query<{ cnt: number }>(
      'SELECT COUNT(*) AS cnt FROM study_sessions WHERE subject_id = ?',
      [id]
    );
    return rows[0]?.cnt ?? 0;
  }
}
