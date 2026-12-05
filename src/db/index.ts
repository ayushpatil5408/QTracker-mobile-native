import type { DatabaseAdapter } from './adapter';
import { CapacitorSqliteAdapter } from './capacitorAdapter';
import { SqlJsMemoryAdapter } from './sqlJsAdapter';
import { runMigrations } from './migrations';

let dbInstance: DatabaseAdapter | null = null;
let initPromise: Promise<DatabaseAdapter> | null = null;

function isTestEnvironment(): boolean {
  return (
    typeof process !== 'undefined' &&
    Boolean(process.env?.VITEST || process.env?.NODE_ENV === 'test')
  );
}

/**
 * Initializes the singleton SQLite database and runs pending migrations.
 * Safe to call multiple times; concurrent callers share the same initialization promise.
 */
export async function initDatabase(): Promise<DatabaseAdapter> {
  if (dbInstance) {
    return dbInstance;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const adapter = isTestEnvironment()
        ? await SqlJsMemoryAdapter.create()
        : await CapacitorSqliteAdapter.create();
      await runMigrations(adapter);
      dbInstance = adapter;
      return adapter;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function getDatabase(): Promise<DatabaseAdapter> {
  if (dbInstance) {
    return dbInstance;
  }
  return initDatabase();
}

/**
 * Injects an in-memory adapter (e.g. SqlJsMemoryAdapter) for unit/integration tests.
 */
export async function setDatabaseForTesting(adapter: DatabaseAdapter): Promise<void> {
  dbInstance = adapter;
  initPromise = Promise.resolve(adapter);
  await runMigrations(adapter);
}

export async function resetDatabaseForTesting(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
  }
  dbInstance = null;
  initPromise = null;
}

export type { DatabaseAdapter, SqlParam, ExecuteResult } from './adapter';
export { MIGRATIONS, runMigrations, getCurrentSchemaVersion } from './migrations';
