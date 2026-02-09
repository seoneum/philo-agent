import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { logger } from '../utils/logger.js';
import { runMigrations } from './migrate.js';
import { DatabaseError } from '../utils/errors.js';

const log = logger.child('db:init');

export interface InitOptions {
  dbPath?: string;
  migrationsDir?: string;
  walMode?: boolean;
  runMigrations?: boolean;
}

const DEFAULT_DB_PATH = join(process.cwd(), 'data', 'philo.sqlite');
const DEFAULT_MIGRATIONS_DIR = join(process.cwd(), 'src', 'db', 'migrations');

export function initDatabase(options: InitOptions = {}): Database.Database {
  const {
    dbPath = DEFAULT_DB_PATH,
    migrationsDir = DEFAULT_MIGRATIONS_DIR,
    walMode = true,
    runMigrations: shouldRunMigrations = true,
  } = options;

  log.info(`Initializing database at ${dbPath}`);

  const dataDir = dirname(dbPath);
  if (!existsSync(dataDir)) {
    log.info(`Creating data directory: ${dataDir}`);
    mkdirSync(dataDir, { recursive: true });
  }

  let db: Database.Database;
  try {
    db = new Database(dbPath);
  } catch (error) {
    throw new DatabaseError(
      `Failed to open database at ${dbPath}`,
      'open',
      error instanceof Error ? error : undefined
    );
  }

  if (walMode) {
    const result = db.pragma('journal_mode = WAL');
    log.info(`Journal mode set to: ${JSON.stringify(result)}`);
  }

  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  if (shouldRunMigrations) {
    try {
      runMigrations(db, migrationsDir);
    } catch (error) {
      db.close();
      throw error;
    }
  }

  log.info('Database initialized successfully');
  return db;
}

export function closeDatabase(db: Database.Database): void {
  try {
    db.close();
    log.info('Database connection closed');
  } catch (error) {
    log.error('Error closing database', { error: String(error) });
  }
}

export function getDatabaseInfo(db: Database.Database): Record<string, unknown> {
  return {
    journalMode: db.pragma('journal_mode', { simple: true }),
    foreignKeys: db.pragma('foreign_keys', { simple: true }),
    walCheckpoint: db.pragma('wal_checkpoint', { simple: true }),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = initDatabase();
  console.log('Database info:', getDatabaseInfo(db));
  closeDatabase(db);
}
