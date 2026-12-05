import { getDatabase } from '@/db';
import { createSqliteRepositories } from './sqlite';
import type { Repositories } from './types';

let cachedAdapter: unknown = null;
let cachedRepos: Repositories | null = null;

export async function getRepositories(): Promise<Repositories> {
  const db = await getDatabase();
  if (cachedRepos && cachedAdapter === db) {
    return cachedRepos;
  }
  cachedAdapter = db;
  cachedRepos = createSqliteRepositories(db);
  return cachedRepos;
}

export function clearRepositoryCache(): void {
  cachedAdapter = null;
  cachedRepos = null;
}

export * from './types';
export { createSqliteRepositories } from './sqlite';
