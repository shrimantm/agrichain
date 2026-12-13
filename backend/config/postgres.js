/**
 * PostgreSQL Database Configuration
 * Uses pg.Pool for connection pooling with local Docker PostgreSQL or DATABASE_URL
 */

const { Pool } = require('pg');
require('dotenv').config();

const poolConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.PG_HOST || 'localhost',
      port: parseInt(process.env.PG_PORT || '5432', 10),
      user: process.env.PG_USER || 'agrichain_user',
      password: process.env.PG_PASSWORD || 'password123',
      database: process.env.PG_DATABASE || 'agrichain',
    };

const pool = new Pool({
  ...poolConfig,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('❌ Unexpected PostgreSQL pool error:', err.message);
});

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
    console.log(`✅ PostgreSQL connected successfully (db: ${rows[0].db})`);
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
  testConnection,
  closePool,
};
