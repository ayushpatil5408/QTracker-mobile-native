import type { DatabaseAdapter } from '@/db/adapter';
import type { User } from '@/types';
import {
  LOCAL_USER_ID,
  type ProfileRepository,
  type UpsertProfileInput,
} from '../types';

interface ProfileRow {
  id: number;
  display_name: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

function mapProfile(row: ProfileRow): User {
  return {
    id: LOCAL_USER_ID,
    displayName: row.display_name,
    email: null,
    timezone: row.timezone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteProfileRepository implements ProfileRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  async get(): Promise<User | null> {
    const rows = await this.db.query<ProfileRow>(
      'SELECT id, display_name, timezone, created_at, updated_at FROM profile WHERE id = 1'
    );
    return rows[0] ? mapProfile(rows[0]) : null;
  }

  async upsert(input: UpsertProfileInput): Promise<User> {
    const now = new Date().toISOString();
    const existing = await this.get();
    if (existing) {
      await this.db.execute(
        'UPDATE profile SET display_name = ?, timezone = ?, updated_at = ? WHERE id = 1',
        [input.displayName.trim(), input.timezone.trim() || 'Asia/Kolkata', now]
      );
    } else {
      await this.db.execute(
        'INSERT INTO profile (id, display_name, timezone, created_at, updated_at) VALUES (1, ?, ?, ?, ?)',
        [input.displayName.trim(), input.timezone.trim() || 'Asia/Kolkata', now, now]
      );
    }
    const updated = await this.get();
    if (!updated) {
      throw new Error('Failed to persist profile.');
    }
    return updated;
  }

  async update(patch: Partial<UpsertProfileInput>): Promise<User> {
    const existing = await this.get();
    if (!existing) {
      return this.upsert({
        displayName: patch.displayName ?? 'Student',
        timezone: patch.timezone ?? 'Asia/Kolkata',
      });
    }
    return this.upsert({
      displayName: patch.displayName ?? existing.displayName,
      timezone: patch.timezone ?? existing.timezone,
    });
  }
}
