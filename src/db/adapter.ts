export type SqlParam = string | number | null;

export interface ExecuteResult {
  changes: number;
}

export interface DatabaseAdapter {
  query<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  execute(sql: string, params?: SqlParam[]): Promise<ExecuteResult>;
  executeScript(sql: string): Promise<void>;
  runInTransaction<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
