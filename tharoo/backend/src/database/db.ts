import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { env } from '../config/env.js';

export type DbDialect = 'sqlite' | 'postgres';

export interface DbClient {
  dialect: DbDialect;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function convertPlaceholders(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

class SqliteDbClient implements DbClient {
  dialect: DbDialect = 'sqlite';
  private db: DatabaseSync;

  constructor(filePath: string) {
    if (filePath !== ':memory:') {
      const resolved = path.resolve(process.cwd(), filePath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      this.db = new DatabaseSync(resolved);
    } else {
      this.db = new DatabaseSync(':memory:');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    return stmt.all(...(params as any[])) as T[];
  }

  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
    const stmt = this.db.prepare(sql);
    return stmt.get(...(params as any[])) as T | undefined;
  }

  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...(params as any[]));
    return { changes: Number(res.changes ?? 0) };
  }

  async exec(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(this);
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class PostgresDbClient implements DbClient {
  dialect: DbDialect = 'postgres';
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString });
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.pool.query(convertPlaceholders(sql), params);
    return res.rows as T[];
  }

  async get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
    const rows = await this.query<T>(sql, params);
    return rows[0];
  }

  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    const res = await this.pool.query(convertPlaceholders(sql), params);
    return { changes: res.rowCount ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    const txClient: DbClient = {
      dialect: 'postgres',
      query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
        const res = await client.query(convertPlaceholders(sql), params);
        return res.rows as R[];
      },
      get: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
        const res = await client.query(convertPlaceholders(sql), params);
        return res.rows[0] as R | undefined;
      },
      run: async (sql: string, params: unknown[] = []) => {
        const res = await client.query(convertPlaceholders(sql), params);
        return { changes: res.rowCount ?? 0 };
      },
      exec: async (sql: string) => {
        await client.query(sql);
      },
      transaction: async <R>(nested: (t: DbClient) => Promise<R>) => nested(txClient),
      close: async () => {},
    };
    try {
      await client.query('BEGIN');
      const result = await fn(txClient);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

let dbInstance: DbClient | null = null;

export function createDb(databaseUrl = env.databaseUrl): DbClient {
  if (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')) {
    return new PostgresDbClient(databaseUrl);
  }
  const filePath = databaseUrl.startsWith('sqlite:') ? databaseUrl.slice('sqlite:'.length) : databaseUrl;
  return new SqliteDbClient(filePath);
}

export function getDb(): DbClient {
  if (!dbInstance) {
    dbInstance = createDb();
  }
  return dbInstance;
}

export function setDb(client: DbClient): void {
  dbInstance = client;
}
