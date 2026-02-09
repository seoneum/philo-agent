import type Database from 'better-sqlite3';

/**
 * Database port interface - abstracts SQLite operations
 */
export interface IDatabase {
  /** Execute a query and return all results */
  query<T = unknown>(sql: string, params?: unknown[]): T[];

  /** Execute a query and return first result */
  queryOne<T = unknown>(sql: string, params?: unknown[]): T | undefined;

  /** Execute a statement (INSERT, UPDATE, DELETE) */
  run(sql: string, params?: unknown[]): RunResult;

  /** Execute raw SQL (for migrations, etc.) */
  exec(sql: string): void;

  /** Run multiple operations in a transaction */
  transaction<T>(fn: () => T): T;

  /** Close the database connection */
  close(): void;

  /** Get the underlying database instance (escape hatch) */
  raw(): Database.Database;
}

export interface RunResult {
  changes: number;
  lastInsertRowid: number | bigint;
}
