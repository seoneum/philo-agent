import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, rmSync } from 'fs';
import { join } from 'path';
import Database from 'better-sqlite3';
import { sha256, stableId } from '../src/utils/hash.js';
import {
  PhiloAgentError,
  NotImplementedError,
  NetworkError,
  DatabaseError,
  ConfigurationError,
  ValidationError,
} from '../src/utils/errors.js';
import { logger, createLogger } from '../src/utils/logger.js';
import { initDatabase, closeDatabase, getDatabaseInfo } from '../src/db/init.js';
import { runMigrations, getCurrentVersion } from '../src/db/migrate.js';

const TEST_DB_PATH = join(process.cwd(), 'data', 'test-setup.sqlite');
const MIGRATIONS_DIR = join(process.cwd(), 'src', 'db', 'migrations');

describe('Project Structure', () => {
  const requiredDirs = [
    'src/ports',
    'src/adapters',
    'src/adapters/mock',
    'src/db',
    'src/db/migrations',
    'src/memory',
    'src/embedding',
    'src/rag',
    'src/dialogue',
    'src/obsidian',
    'src/utils',
    'skill',
    'skill/prompts',
    'skill/references',
    'skill/assets',
    'data',
    'data/cache',
    'tests',
    'tests/fixtures',
    'tests/fixtures/sep',
    'tests/fixtures/golden',
  ];

  it.each(requiredDirs)('directory %s exists', (dir) => {
    const fullPath = join(process.cwd(), dir);
    expect(existsSync(fullPath)).toBe(true);
  });

  it('socrates/ directory does NOT exist', () => {
    const socratesPath = join(process.cwd(), 'socrates');
    expect(existsSync(socratesPath)).toBe(false);
  });
});

describe('Utils: hash.ts', () => {
  it('sha256 produces consistent hex output', () => {
    const input = 'Virtue is knowledge - Socrates';
    const hash1 = sha256(input);
    const hash2 = sha256(input);
    
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('sha256 produces different hashes for different inputs', () => {
    const hash1 = sha256('hello');
    const hash2 = sha256('world');
    
    expect(hash1).not.toBe(hash2);
  });

  it('stableId combines parts with delimiter', () => {
    const id1 = stableId('file.md', '0');
    const id2 = stableId('file.md', '1');
    const id1Again = stableId('file.md', '0');
    
    expect(id1).toBe(id1Again);
    expect(id1).not.toBe(id2);
    expect(id1).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('Utils: errors.ts', () => {
  it('PhiloAgentError is instanceof Error', () => {
    const error = new PhiloAgentError('test');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('PhiloAgentError');
  });

  it('NotImplementedError includes feature and version', () => {
    const error = new NotImplementedError('Hegelian mode', 'v1.1');
    expect(error.message).toContain('Hegelian mode');
    expect(error.message).toContain('v1.1');
  });

  it('NetworkError includes url and statusCode', () => {
    const error = new NetworkError('Failed to fetch', 'https://example.com', 404);
    expect(error.url).toBe('https://example.com');
    expect(error.statusCode).toBe(404);
  });

  it('DatabaseError includes operation and cause', () => {
    const cause = new Error('SQLITE_ERROR');
    const error = new DatabaseError('Query failed', 'SELECT', cause);
    expect(error.operation).toBe('SELECT');
    expect(error.cause).toBe(cause);
  });

  it('ConfigurationError includes key', () => {
    const error = new ConfigurationError('OPENAI_API_KEY');
    expect(error.key).toBe('OPENAI_API_KEY');
    expect(error.message).toContain('OPENAI_API_KEY');
  });

  it('ValidationError includes field', () => {
    const error = new ValidationError('Invalid email', 'email');
    expect(error.field).toBe('email');
  });
});

describe('Utils: logger.ts', () => {
  it('default logger exists', () => {
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.error).toBe('function');
  });

  it('createLogger creates child logger', () => {
    const child = createLogger('test-module');
    expect(child).toBeDefined();
    expect(typeof child.info).toBe('function');
  });

  it('logger.child creates prefixed logger', () => {
    const child = logger.child('submodule');
    expect(child).toBeDefined();
  });
});

describe('Database: init.ts and migrate.ts', () => {
  let db: Database.Database;

  beforeAll(() => {
    // Clean up any existing test database
    if (existsSync(TEST_DB_PATH)) {
      rmSync(TEST_DB_PATH);
    }
  });

  afterAll(() => {
    if (db) {
      closeDatabase(db);
    }
    // Clean up test database
    if (existsSync(TEST_DB_PATH)) {
      rmSync(TEST_DB_PATH);
    }
    // Also clean up WAL files
    if (existsSync(`${TEST_DB_PATH}-wal`)) {
      rmSync(`${TEST_DB_PATH}-wal`);
    }
    if (existsSync(`${TEST_DB_PATH}-shm`)) {
      rmSync(`${TEST_DB_PATH}-shm`);
    }
  });

  it('initDatabase creates database file', () => {
    db = initDatabase({
      dbPath: TEST_DB_PATH,
      migrationsDir: MIGRATIONS_DIR,
    });
    
    expect(existsSync(TEST_DB_PATH)).toBe(true);
  });

  it('WAL mode is enabled', () => {
    const info = getDatabaseInfo(db);
    expect(info.journalMode).toBe('wal');
  });

  it('schema_version table exists after migration', () => {
    const result = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='schema_version'"
    ).get() as { name: string } | undefined;
    
    expect(result?.name).toBe('schema_version');
  });

  it('getCurrentVersion returns correct version', () => {
    const version = getCurrentVersion(db);
    expect(version).toBeGreaterThanOrEqual(1);
  });

  it('migration 001 is recorded in schema_version', () => {
    const result = db.prepare(
      'SELECT version, description FROM schema_version WHERE version = 1'
    ).get() as { version: number; description: string } | undefined;
    
    expect(result?.version).toBe(1);
    expect(result?.description).toBeTruthy();
  });

  it('runMigrations is idempotent', () => {
    const versionBefore = getCurrentVersion(db);
    runMigrations(db, MIGRATIONS_DIR);
    const versionAfter = getCurrentVersion(db);
    
    expect(versionAfter).toBe(versionBefore);
  });
});

describe('Config Files', () => {
  it('package.json exists and is valid JSON', () => {
    const pkgPath = join(process.cwd(), 'package.json');
    expect(existsSync(pkgPath)).toBe(true);
    
    const pkg = require(pkgPath);
    expect(pkg.name).toBe('philo-agent');
    expect(pkg.dependencies).toHaveProperty('better-sqlite3');
    expect(pkg.devDependencies).toHaveProperty('vitest');
  });

  it('tsconfig.json exists', () => {
    const tsconfigPath = join(process.cwd(), 'tsconfig.json');
    expect(existsSync(tsconfigPath)).toBe(true);
  });

  it('vitest.config.ts exists', () => {
    const vitestPath = join(process.cwd(), 'vitest.config.ts');
    expect(existsSync(vitestPath)).toBe(true);
  });

  it('.gitignore exists', () => {
    const gitignorePath = join(process.cwd(), '.gitignore');
    expect(existsSync(gitignorePath)).toBe(true);
  });
});
