import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Return DATE columns as plain 'YYYY-MM-DD' strings so time zones can't shift the day.
pg.types.setTypeParser(1082, (value) => value);

// Connection settings come from DATABASE_URL (see .env.example)
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('Unexpected Postgres pool error:', err);
});

export const query = (text, params) => pool.query(text, params);

/** Runs fn(client) inside a transaction. */
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Creates the database named in DATABASE_URL if it does not exist yet.
async function createDatabase() {
  const url = new URL(process.env.DATABASE_URL);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: url.toString() });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    console.log(`[db] created database "${name}"`);
  } finally {
    await admin.end();
  }
}

/** Makes sure the database and tables exist. Safe to call on every start. */
export async function initDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  }
  const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  try {
    await pool.query(schema);
  } catch (err) {
    if (err.code !== '3D000') throw err; // 3D000 = database does not exist
    await createDatabase();
    await pool.query(schema);
  }
}

export default pool;
