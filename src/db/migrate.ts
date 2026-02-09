import Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { logger } from '../utils/logger.js';
import { DatabaseError } from '../utils/errors.js';

const log = logger.child('migrate');

interface MigrationFile {
  version: number;
  filename: string;
  path: string;
}

function getMigrationFiles(migrationsDir: string): MigrationFile[] {
  const files = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .map(filename => {
      const match = filename.match(/^(\d+)_/);
      if (!match) return null;
      return {
        version: parseInt(match[1], 10),
        filename,
        path: join(migrationsDir, filename),
      };
    })
    .filter((f): f is MigrationFile => f !== null)
    .sort((a, b) => a.version - b.version);

  return files;
}

function getCurrentVersion(db: Database.Database): number {
  try {
    const result = db.prepare(
      'SELECT MAX(version) as version FROM schema_version'
    ).get() as { version: number | null } | undefined;
    return result?.version ?? 0;
  } catch {
    return 0;
  }
}

export function runMigrations(db: Database.Database, migrationsDir: string): number {
  const migrations = getMigrationFiles(migrationsDir);
  const currentVersion = getCurrentVersion(db);
  
  log.info(`Current schema version: ${currentVersion}`);
  log.info(`Found ${migrations.length} migration files`);

  const pending = migrations.filter(m => m.version > currentVersion);
  
  if (pending.length === 0) {
    log.info('No pending migrations');
    return currentVersion;
  }

  log.info(`Running ${pending.length} pending migrations...`);

  for (const migration of pending) {
    log.info(`Applying migration ${migration.version}: ${migration.filename}`);
    
    const sql = readFileSync(migration.path, 'utf-8');
    
    try {
      db.exec(sql);
      log.info(`Migration ${migration.version} applied successfully`);
    } catch (error) {
      throw new DatabaseError(
        `Failed to apply migration ${migration.version}: ${migration.filename}`,
        'migration',
        error instanceof Error ? error : undefined
      );
    }
  }

  const newVersion = getCurrentVersion(db);
  log.info(`Migrations complete. Schema version: ${newVersion}`);
  
  return newVersion;
}

export function hasPendingMigrations(db: Database.Database, migrationsDir: string): boolean {
  const migrations = getMigrationFiles(migrationsDir);
  const currentVersion = getCurrentVersion(db);
  return migrations.some(m => m.version > currentVersion);
}

export { getCurrentVersion, getMigrationFiles };
