import type { DatabaseAdapter } from '../adapter';
import type { Migration } from './types';
import { migration001InitialSchema } from './001_initial_schema';
import { migration002AddStudyActivityType } from './002_add_study_activity_type';
import { migration003AddActivityBlocks } from './003_add_activity_blocks';

export type { Migration } from './types';

export const MIGRATIONS: readonly Migration[] = [
  migration001InitialSchema,
  migration002AddStudyActivityType,
  migration003AddActivityBlocks,
];

export interface SchemaVersionRow {
  version: number;
  name: string;
  applied_at: string;
}

export async function runMigrations(
  db: DatabaseAdapter,
  migrations: readonly Migration[] = MIGRATIONS
): Promise<number> {
  await db.executeScript(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const rows = await db.query<{ version: number }>(
    'SELECT COALESCE(MAX(version), 0) AS version FROM schema_version'
  );
  let currentVersion = rows[0]?.version ?? 0;

  const pending = [...migrations]
    .filter((m) => m.version > currentVersion)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    await db.runInTransaction(async () => {
      await migration.up(db);
      await db.execute(
        'INSERT INTO schema_version (version, name, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.name, new Date().toISOString()]
      );
    });
    currentVersion = migration.version;
  }

  return currentVersion;
}

export async function getCurrentSchemaVersion(db: DatabaseAdapter): Promise<number> {
  const rows = await db.query<{ version: number }>(
    'SELECT COALESCE(MAX(version), 0) AS version FROM schema_version'
  );
  return rows[0]?.version ?? 0;
}
