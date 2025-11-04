/**
 * Database Setup Script
 * Creates the agrichain database and tables if they don't exist
 */

const mysql = require('mysql2/promise');
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const setupDatabase = async () => {
  let connection;
  
  try {
    // Connect to MySQL without specifying database
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || 'Qwerty@123',
      port: process.env.DB_PORT || 3306,
    });

    console.log('🔗 Connected to MySQL server');

    // Create database if it doesn't exist
    await connection.execute('CREATE DATABASE IF NOT EXISTS agrichain');
    console.log('✅ Database "agrichain" created or verified');

    // Use the agrichain database
    await connection.execute('USE agrichain');

    // Read and execute schema.sql
    const schemaPath = path.join(__dirname, '../sql/schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, 'utf8');
      const statements = schema.split(';').filter(stmt => stmt.trim());
      
      for (const statement of statements) {
        if (statement.trim()) {
          await connection.execute(statement);
        }
      }
      console.log('✅ Database schema created successfully');
    }

    // Read and execute stored_procedures.sql
    const proceduresPath = path.join(__dirname, '../sql/stored_procedures.sql');
    if (fs.existsSync(proceduresPath)) {
      const procedures = fs.readFileSync(proceduresPath, 'utf8');
      const statements = procedures.split('$$').filter(stmt => stmt.trim());
      
      for (const statement of statements) {
        if (statement.trim() && !statement.trim().startsWith('DELIMITER')) {
          try {
            await connection.execute(statement);
          } catch (error) {
            // Ignore errors for procedures that might already exist
            if (!error.message.includes('already exists')) {
              console.warn('⚠️ Procedure warning:', error.message);
            }
          }
        }
      }
      console.log('✅ Stored procedures created successfully');
    }

    // Read and execute sample_data.sql (optional)
    const sampleDataPath = path.join(__dirname, '../sql/sample_data.sql');
    if (fs.existsSync(sampleDataPath)) {
      const sampleData = fs.readFileSync(sampleDataPath, 'utf8');
      const statements = sampleData.split(';').filter(stmt => stmt.trim());
      
      for (const statement of statements) {
        if (statement.trim()) {
          try {
            await connection.execute(statement);
          } catch (error) {
            // Ignore duplicate entry errors
            if (!error.message.includes('Duplicate entry')) {
              console.warn('⚠️ Sample data warning:', error.message);
            }
          }
        }
      }
      console.log('✅ Sample data inserted successfully');
    }

    console.log('🎉 Database setup completed successfully!');
    
  } catch (error) {
    console.error('❌ Database setup failed:', error.message);
    console.error('Make sure MySQL is running and credentials are correct in .env file');
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Run if called directly
if (require.main === module) {
  setupDatabase();
}

module.exports = { setupDatabase };