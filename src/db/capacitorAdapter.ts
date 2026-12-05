import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import type { DatabaseAdapter, ExecuteResult, SqlParam } from './adapter';

const DB_NAME = 'qtracker';

/**
 * Capacitor SQLite DatabaseAdapter.
 * - On iOS/Android: uses native SQLite via @capacitor-community/sqlite.
 * - On Web (vite dev/preview): initializes jeep-sqlite + sql-wasm.wasm in IndexedDB.
 */
export class CapacitorSqliteAdapter implements DatabaseAdapter {
  private sqlite: SQLiteConnection;
  private db: SQLiteDBConnection | null = null;
  private isWeb: boolean;
  private txDepth = 0;

  private constructor() {
    this.sqlite = new SQLiteConnection(CapacitorSQLite);
    this.isWeb = Capacitor.getPlatform() === 'web';
  }

  static async create(): Promise<CapacitorSqliteAdapter> {
    const adapter = new CapacitorSqliteAdapter();
    await adapter.open();
    return adapter;
  }

  private async ensureWebStore(): Promise<void> {
    if (!this.isWeb) return;

    const { defineCustomElements } = await import('jeep-sqlite/loader');
    defineCustomElements(window);

    if (!document.querySelector('jeep-sqlite')) {
      const jeepEl = document.createElement('jeep-sqlite');
      jeepEl.setAttribute('wasmPath', '/assets');
      document.body.appendChild(jeepEl);
    }

    await customElements.whenDefined('jeep-sqlite');
    await this.sqlite.initWebStore();
  }

  private async open(): Promise<void> {
    await this.ensureWebStore();

    const retCC = (await this.sqlite.checkConnectionsConsistency()).result;
    const isConn = (await this.sqlite.isConnection(DB_NAME, false)).result;

    if (retCC && isConn) {
      this.db = await this.sqlite.retrieveConnection(DB_NAME, false);
    } else {
      this.db = await this.sqlite.createConnection(
        DB_NAME,
        false,
        'no-encryption',
        1,
        false
      );
    }

    await this.db.open();
    await this.db.execute('PRAGMA foreign_keys = ON;');
  }

  private getDb(): SQLiteDBConnection {
    if (!this.db) {
      throw new Error('SQLite database connection is not open.');
    }
    return this.db;
  }

  private async persistWebStoreIfNeeded(): Promise<void> {
    if (this.isWeb && this.txDepth === 0) {
      await this.sqlite.saveToStore(DB_NAME);
    }
  }

  async query<T = Record<string, unknown>>(
    sql: string,
    params: SqlParam[] = []
  ): Promise<T[]> {
    const db = this.getDb();
    const res = await db.query(sql, params);
    return (res.values ?? []) as T[];
  }

  async execute(sql: string, params: SqlParam[] = []): Promise<ExecuteResult> {
    const db = this.getDb();
    const res = await db.run(sql, params, false);
    await this.persistWebStoreIfNeeded();
    return { changes: res.changes?.changes ?? 0 };
  }

  async executeScript(sql: string): Promise<void> {
    const db = this.getDb();
    await db.execute(sql, false);
    await this.persistWebStoreIfNeeded();
  }

  async runInTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const db = this.getDb();
    const depth = this.txDepth;
    this.txDepth += 1;

    if (depth === 0) {
      await db.execute('BEGIN IMMEDIATE;', false);
    } else {
      await db.execute(`SAVEPOINT sp_${depth};`, false);
    }

    try {
      const result = await fn();
      if (depth === 0) {
        await db.execute('COMMIT;', false);
      } else {
        await db.execute(`RELEASE SAVEPOINT sp_${depth};`, false);
      }
      this.txDepth -= 1;
      await this.persistWebStoreIfNeeded();
      return result;
    } catch (error) {
      if (depth === 0) {
        await db.execute('ROLLBACK;', false);
      } else {
        await db.execute(`ROLLBACK TO SAVEPOINT sp_${depth};`, false);
        await db.execute(`RELEASE SAVEPOINT sp_${depth};`, false);
      }
      this.txDepth -= 1;
      throw error;
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.persistWebStoreIfNeeded();
      await this.sqlite.closeConnection(DB_NAME, false);
      this.db = null;
    }
  }
}
