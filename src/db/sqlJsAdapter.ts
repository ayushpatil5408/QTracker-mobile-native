import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import type { DatabaseAdapter, ExecuteResult, SqlParam } from './adapter';

let sqlJsPromise: Promise<Awaited<ReturnType<typeof initSqlJs>>> | null = null;

function getSqlJs() {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs();
  }
  return sqlJsPromise;
}

/**
 * In-memory sql.js DatabaseAdapter for unit/integration tests and Node scripts.
 * Enforces PRAGMA foreign_keys = ON and supports nested transactions via savepoints.
 */
export class SqlJsMemoryAdapter implements DatabaseAdapter {
  private db: SqlJsDatabase;
  private txDepth = 0;

  private constructor(db: SqlJsDatabase) {
    this.db = db;
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  static async create(): Promise<SqlJsMemoryAdapter> {
    const SQL = await getSqlJs();
    const db = new SQL.Database();
    return new SqlJsMemoryAdapter(db);
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: SqlParam[] = []
  ): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    try {
      if (params.length > 0) {
        stmt.bind(params);
      }
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
    this.db.run(sql, params);
    return { changes: this.db.getRowsModified() };
  }

  async executeScript(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const depth = this.txDepth;
    this.txDepth += 1;

    if (depth === 0) {
      this.db.run('BEGIN IMMEDIATE;');
    } else {
      this.db.run(`SAVEPOINT sp_${depth};`);
    }

    try {
      const result = await fn();
      if (depth === 0) {
        this.db.run('COMMIT;');
      } else {
        this.db.run(`RELEASE SAVEPOINT sp_${depth};`);
      }
      return result;
    } catch (error) {
      if (depth === 0) {
        this.db.run('ROLLBACK;');
      } else {
        this.db.run(`ROLLBACK TO SAVEPOINT sp_${depth};`);
        this.db.run(`RELEASE SAVEPOINT sp_${depth};`);
      }
      throw error;
    } finally {
      this.txDepth -= 1;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}
