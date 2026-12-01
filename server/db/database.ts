import { Pool, PoolClient } from 'pg';
import { EXPOSED } from '../lib/envSecurity.ts';

// ─── Connection Pool ───────────────────────────────────────────────────
const isRemoteDb = Boolean(
  process.env.DATABASE_URL &&
  !process.env.DATABASE_URL.includes('127.0.0.1') &&
  !process.env.DATABASE_URL.includes('localhost')
);

// Internetga ochiq muhit O'Z bazasiga ulanishi SHART. Quyidagi lokal fallback
// faqat development uchun — ochiq muhitda (production/staging/preview/unset
// NODE_ENV) fail-closed bo'lamiz, shunda konfiguratsiya xatosi jimgina lokal
// malumotlarga ulanib qolmaydi.
if (!process.env.DATABASE_URL && EXPOSED) {
  throw new Error("FATAL: DATABASE_URL sozlanmagan — ochiq muhitda ishga tushirish taqiqlanadi.");
}

// Masofaviy baza uchun sertifikat tekshiriladi. Faqat provayder CA'sini
// o'rnatib bo'lmaydigan holatda DB_SSL_REJECT_UNAUTHORIZED=false qo'ying.
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://footicket:footicket@127.0.0.1:5432/footicket?options=-csearch_path%3Dfooticket',
  ssl: isRemoteDb
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : undefined,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('PostgreSQL pool error:', err);
});

export { pool };

/**
 * SQL'dagi `?` placeholder'larni PostgreSQL'ning `$n` ko'rinishiga o'giradi.
 * Satr ichidagi ('' bilan qochirilgan) savol belgilariga tegmaydi.
 */
function convertPlaceholders(sql: string): string {
  if (!sql.includes('?')) return sql;
  let idx = 1;
  return sql.replace(/'(?:''|[^'])*'|\?/g, (match) => {
    if (match === '?') {
      return `$${idx++}`;
    }
    return match;
  });
}

export async function queryAll<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const convertedSql = convertPlaceholders(sql);
  const res = await pool.query(convertedSql, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const convertedSql = convertPlaceholders(sql);
  const res = await pool.query(convertedSql, params);
  return res.rows.length > 0 ? (res.rows[0] as T) : null;
}

export async function runQuery(sql: string, params: any[] = []): Promise<{ changes: number }> {
  const convertedSql = convertPlaceholders(sql);
  const res = await pool.query(convertedSql, params);
  return { changes: res.rowCount ?? 0 };
}

export async function runTransaction(fn: (client: PoolClient) => Promise<void>): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await fn(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Tranzaksiya ICHIDA `?` → `$n` bilan so'rov yuborish uchun yordamchi. */
export async function txQuery<T = any>(client: PoolClient, sql: string, params: any[] = []): Promise<T[]> {
  const res = await client.query(convertPlaceholders(sql), params);
  return res.rows as T[];
}

/** Compat shim — PostgreSQL uchun no-op. */
export function persistDb() {}
export async function getDb() { return pool; }
