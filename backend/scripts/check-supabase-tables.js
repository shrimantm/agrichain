/**
 * Check Supabase Tables
 * Verifies if all required tables exist in Supabase
 */

const { supabase } = require('../config/supabase');

const checkTables = async () => {
  console.log('🔍 Checking Supabase tables...\n');

  const tables = ['users', 'products', 'bids', 'orders'];
  
  for (const table of tables) {
    try {
      // Try to select from each table
      const { data, error, count } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });

      if (error) {
        if (error.code === 'PGRST116') {
          console.log(`❌ Table '${table}' does NOT exist`);
          console.log(`   Error: ${error.message}`);
        } else {
          console.log(`⚠️  Table '${table}' exists but has issues: ${error.message}`);
        }
      } else {
        console.log(`✅ Table '${table}' exists and is accessible (${count || 0} rows)`);
      }
    } catch (err) {
      console.log(`❌ Error checking table '${table}': ${err.message}`);
    }
  }

  console.log(`\n📋 Instructions to create tables:`);
  console.log(`1. Go to: https://app.supabase.com/project/oyxtyujhzrkivoacchds`);
  console.log(`2. Navigate to 'SQL Editor'`);
  console.log(`3. Copy and paste the SQL from: backend/sql/SETUP_SUPABASE_MANUAL.sql`);
  console.log(`4. Click 'Run' to execute`);
  console.log(`5. Then run this script again to verify\n`);
};

// Run the check
if (require.main === module) {
  checkTables().then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
}

module.exports = { checkTables };