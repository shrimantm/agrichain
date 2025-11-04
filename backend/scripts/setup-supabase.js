/**
 * Supabase Database Setup Script
 * Creates tables and functions in Supabase
 */

const { supabase } = require('../config/supabase');
const fs = require('fs');
const path = require('path');

const setupSupabaseDatabase = async () => {
  try {
    console.log('🔧 Setting up Supabase database...');

    // Test connection first
    const { data, error } = await supabase
      .from('users')
      .select('count', { count: 'exact', head: true });

    if (error && error.code === 'PGRST116') {
      console.log('📋 Tables not found. Creating database schema...');
      
      // Read schema file
      const schemaPath = path.join(__dirname, '../sql/supabase_schema.sql');
      const schema = fs.readFileSync(schemaPath, 'utf8');
      
      console.log(`
⚠️  MANUAL SETUP REQUIRED ⚠️

To complete the Supabase setup, please:

1. Go to your Supabase dashboard: https://app.supabase.com/project/oyxtyujhzrkivoacchds
2. Navigate to "SQL Editor"
3. Create a new query and paste the following SQL:

${schema}

4. Click "Run" to execute the schema

5. Then run the functions from supabase_functions.sql:
`);

      // Read functions file
      const functionsPath = path.join(__dirname, '../sql/supabase_functions.sql');
      const functions = fs.readFileSync(functionsPath, 'utf8');
      
      console.log(functions);
      
      console.log(`
6. After running both SQL files, your Supabase database will be ready!

Alternative: You can also create tables manually in the Supabase dashboard:
- Go to "Table Editor"
- Create tables: users, products, bids, orders
- Set up the columns as defined in the schema

🔍 Schema files location:
- Schema: ${schemaPath}
- Functions: ${functionsPath}
`);
      
    } else if (error) {
      throw error;
    } else {
      console.log('✅ Supabase database is already set up and accessible');
      
      // Test each table
      const tables = ['users', 'products', 'bids', 'orders'];
      
      for (const table of tables) {
        const { error: tableError } = await supabase
          .from(table)
          .select('count', { count: 'exact', head: true });
        
        if (tableError) {
          console.log(`❌ Table '${table}' not accessible: ${tableError.message}`);
        } else {
          console.log(`✅ Table '${table}' is ready`);
        }
      }
    }

    console.log(`
🎉 Setup process completed!

Next steps:
1. Make sure all tables are created in Supabase
2. Run: npm install
3. Run: npm run dev

Your Supabase project: https://app.supabase.com/project/oyxtyujhzrkivoacchds
`);

  } catch (error) {
    console.error('❌ Supabase setup failed:', error.message);
    console.log(`
🔧 Troubleshooting:
1. Check your internet connection
2. Verify Supabase credentials in .env file
3. Make sure your Supabase project is active
4. Check the Supabase dashboard for any issues
`);
  }
};

// Run if called directly
if (require.main === module) {
  setupSupabaseDatabase();
}

module.exports = { setupSupabaseDatabase };