/**
 * Deprecated Supabase Configuration
 * Replaced by local PostgreSQL (./postgres.js). Kept without credentials for reference.
 */

require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.warn('⚠️ Supabase is deprecated; backend now uses PostgreSQL (backend/config/postgres.js).');
}

module.exports = {
  supabaseUrl,
  supabaseKey,
};