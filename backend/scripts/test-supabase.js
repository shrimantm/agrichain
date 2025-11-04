/**
 * Test Supabase Connection and Operations
 * Tests basic CRUD operations with Supabase
 */

const { supabase } = require('./config/supabase');

const testSupabaseOperations = async () => {
  console.log('🧪 Testing Supabase Operations...\n');

  try {
    // Test 1: Check connection by listing tables
    console.log('1. Testing connection...');
    const { data: tables, error: tableError } = await supabase.rpc('get_schema_tables');
    
    if (tableError) {
      console.log('   Connection test (RPC not available, trying direct table access)');
    } else {
      console.log('   ✅ Connection successful, RPC works');
    }

    // Test 2: Try to read from users table
    console.log('2. Testing users table access...');
    const { data: usersTest, error: usersError } = await supabase
      .from('users')
      .select('count', { count: 'exact', head: true });

    if (usersError) {
      console.log(`   ❌ Users table error: ${usersError.message}`);
      console.log(`   Code: ${usersError.code}`);
    } else {
      console.log(`   ✅ Users table accessible (${usersTest} rows)`);
    }

    // Test 3: Try a simple insert and delete
    console.log('3. Testing insert operation...');
    const testUser = {
      email: 'test@test.com',
      password: 'hashedpassword123',
      name: 'Test User',
      role: 'farmer',
      phone: '1234567890'
    };

    const { data: insertData, error: insertError } = await supabase
      .from('users')
      .insert([testUser])
      .select()
      .maybeSingle();

    if (insertError) {
      console.log(`   ❌ Insert failed: ${insertError.message}`);
      console.log(`   Code: ${insertError.code}`);
      console.log(`   Details: ${insertError.details}`);
      console.log(`   Hint: ${insertError.hint}`);
    } else {
      console.log(`   ✅ Insert successful: User ID ${insertData.id}`);
      
      // Clean up - delete the test user
      const { error: deleteError } = await supabase
        .from('users')
        .delete()
        .eq('id', insertData.id);

      if (deleteError) {
        console.log(`   ⚠️  Cleanup failed: ${deleteError.message}`);
      } else {
        console.log(`   ✅ Cleanup successful: Test user deleted`);
      }
    }

    // Test 4: Check all required tables exist
    console.log('4. Checking all required tables...');
    const tables_to_check = ['users', 'products', 'bids', 'orders'];
    
    for (const table of tables_to_check) {
      const { data, error } = await supabase
        .from(table)
        .select('count', { count: 'exact', head: true });
      
      if (error) {
        console.log(`   ❌ Table '${table}': ${error.message}`);
      } else {
        console.log(`   ✅ Table '${table}': Ready (${data || 0} rows)`);
      }
    }

    console.log('\n🎯 Test Summary:');
    console.log('If all tests passed, your Supabase setup is working correctly!');
    console.log('If there are errors, check:');
    console.log('- Supabase URL and API key in .env file');
    console.log('- Table creation in Supabase dashboard');
    console.log('- Network connectivity');

  } catch (error) {
    console.error('❌ Unexpected error during testing:', error);
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Check your .env file has correct SUPABASE_URL and SUPABASE_ANON_KEY');
    console.log('2. Verify tables exist in Supabase dashboard');
    console.log('3. Check internet connection');
  }
};

// Run the test
if (require.main === module) {
  testSupabaseOperations().then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error('Test failed:', error);
    process.exit(1);
  });
}

module.exports = { testSupabaseOperations };