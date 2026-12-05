import type { DatabaseAdapter } from '../adapter';

export interface Migration {
  version: number;
  name: string;
  up: (db: DatabaseAdapter) => Promise<void>;
}
