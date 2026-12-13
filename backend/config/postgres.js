/**
 * PostgreSQL Database Configuration
 * Supports cloud Neon (root .env.local / DATABASE_URL) and local Docker PostgreSQL (backend/.env).
 * Uses pooled DATABASE_URL for app queries and direct DATABASE_URL_UNPOOLED for migrations/setup.
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { Pool } = require('pg');

dotenv.config();

const resolveNeonEnv = () => {
  const candidatePaths = [
    path.resolve(__dirname, '../../.env.local'),
    path.resolve(__dirname, '../.env.local'),
  ];
  for (const envPath of candidatePaths) {
    if (!fs.existsSync(envPath)) continue;
    const parsed = dotenv.parse(fs.readFileSync(envPath, 'utf8'));
    if (parsed.DATABASE_URL) {
      return { ...parsed, source: path.basename(envPath) };
    }
  }
  return null;
};

const buildPoolConfig = ({ direct = false } = {}) => {
  const useLocal = process.env.USE_LOCAL_DB === 'true';

  if (!useLocal) {
    const envUrl = direct
      ? process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
      : process.env.DATABASE_URL;

    if (envUrl) {
      const isLocalUrl = envUrl.includes('localhost') || envUrl.includes('127.0.0.1') || envUrl.includes('@postgres:');
      return {
        config: {
          connectionString: envUrl,
          ...(isLocalUrl ? {} : { ssl: { rejectUnauthorized: false } }),
        },
        label: isLocalUrl ? 'PostgreSQL (DATABASE_URL)' : 'Neon PostgreSQL (cloud)',
      };
    }

    const neonEnv = resolveNeonEnv();
    if (neonEnv?.DATABASE_URL) {
      const connStr = direct
        ? neonEnv.DATABASE_URL_UNPOOLED || neonEnv.DATABASE_URL
        : neonEnv.DATABASE_URL;
      return {
        config: {
          connectionString: connStr,
          ssl: { rejectUnauthorized: false },
        },
        label: `Neon PostgreSQL (${neonEnv.NEON_BRANCH || 'cloud'})`,
      };
    }
  }

  const host = process.env.PG_HOST || 'localhost';
  const port = parseInt(process.env.PG_PORT || '5432', 10);
  const database = process.env.PG_DATABASE || 'agrichain';
  return {
    config: {
      host,
      port,
      user: process.env.PG_USER || 'agrichain_user',
      password: process.env.PG_PASSWORD || 'password123',
      database,
    },
    label: `Local PostgreSQL (${host}:${port}/${database})`,
  };
};

const primary = buildPoolConfig({ direct: false });

const pool = new Pool({
  ...primary.config,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('❌ Unexpected PostgreSQL pool error:', err.message);
});

/**
 * Create a direct (non-pooled) pool for schema migrations/DDL (recommended by Neon)
 */
const createDirectPool = () => {
  const direct = buildPoolConfig({ direct: true });
  return new Pool({
    ...direct.config,
    max: 3,
    connectionTimeoutMillis: 15000,
  });
};

const getPostgresLabel = () => primary.label;

/**
 * Execute a parameterized SQL query
 */
const query = (text, params = []) => pool.query(text, params);

/**
 * Acquire a client from the pool for multi-statement transactions
 */
const getClient = () => pool.connect();

/**
 * Test PostgreSQL connection
 */
const testConnection = async () => {
  try {
    const { rows } = await pool.query('SELECT NOW() AS now, current_database() AS db');
    console.log(`✅ PostgreSQL connected successfully (${primary.label}, db: ${rows[0].db})`);
    return true;
  } catch (error) {
    console.error('❌ PostgreSQL connection failed:', error.message);
    throw error;
  }
};

/**
 * Close PostgreSQL pool
 */
const closePool = async () => {
  await pool.end();
  console.log('PostgreSQL pool closed');
};

module.exports = {
  pool,
  query,
  getClient,
  createDirectPool,
  getPostgresLabel,
  testConnection,
  closePool,
};
