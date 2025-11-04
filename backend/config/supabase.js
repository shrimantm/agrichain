/**
 * Supabase Database Configuration
 * Replaces MySQL with Supabase PostgreSQL
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://oyxtyujhzrkivoacchds.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95eHR5dWpoenJraXZvYWNjaGRzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE2MjQ4OTQsImV4cCI6MjA3NzIwMDg5NH0.HUnAtlW0zj2yrQAviWLuFw8Cy86s3fHtk1h8K6We12I';

// Create Supabase client
const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Test Supabase connection
 */
const testConnection = async () => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('count', { count: 'exact', head: true });
    
    if (error && error.code !== 'PGRST116') {
      // PGRST116 is "relation does not exist" - expected if tables aren't created yet
      throw error;
    }
    
    console.log('✅ Supabase connected successfully');
    return true;
  } catch (error) {
    console.error('❌ Supabase connection failed:', error.message);
    return false;
  }
};

/**
 * Custom query function to maintain compatibility with existing MySQL code
 */
const query = async (sql, params = []) => {
  try {
    // This is a simplified adapter - for complex queries, you'll need to convert them to Supabase syntax
    console.warn('⚠️ Raw SQL query detected. Consider using Supabase client methods instead.');
    console.log('SQL:', sql);
    console.log('Params:', params);
    
    // Return empty result for now - you'll need to convert each query
    return [[], {}];
  } catch (error) {
    throw error;
  }
};

module.exports = {
  supabase,
  query,
  testConnection
};