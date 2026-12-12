import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

export interface RealtimeDb {
  dialect: 'sqlite' | 'postgres' | 'memory';
  get<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<void>;
  close(): Promise<void>;
}

function toPgPlaceholders(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export async function createRealtimeDb(databaseUrl: string): Promise<RealtimeDb> {
  if (databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')) {
    const pool = new pg.Pool({ connectionString: databaseUrl });
    return {
      dialect: 'postgres',
      async get<T = Record<string, any>>(sql: string, params: unknown[] = []) {
        const res = await pool.query(toPgPlaceholders(sql), params);
        return res.rows[0] as T | undefined;
      },
      async run(sql: string, params: unknown[] = []) {
        await pool.query(toPgPlaceholders(sql), params);
      },
      async close() {
        await pool.end();
      },
    };
  }

  // Try built-in node:sqlite (Node 22.5+)
  try {
    const sqliteMod = await import('node:sqlite');
    const filePath = databaseUrl.startsWith('sqlite:') ? databaseUrl.slice('sqlite:'.length) : databaseUrl;
    const resolved = path.resolve(process.cwd(), filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    const db = new sqliteMod.DatabaseSync(resolved);
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA journal_mode = WAL;');

    return {
      dialect: 'sqlite',
      async get<T = Record<string, any>>(sql: string, params: unknown[] = []) {
        return db.prepare(sql).get(...(params as any[])) as T | undefined;
      },
      async run(sql: string, params: unknown[] = []) {
        db.prepare(sql).run(...(params as any[]));
      },
      async close() {
        db.close();
      },
    };
  } catch {
    console.warn('[VPS_REALTIME] node:sqlite unavailable on Node <22.5 and no DATABASE_URL postgres:// configured; running in stateless bridge mode until DATABASE_URL is set.');
    return {
      dialect: 'memory',
      async get() {
        return undefined;
      },
      async run() {},
      async close() {},
    };
  }
}
