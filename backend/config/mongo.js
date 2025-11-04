/**
 * MongoDB Database Configuration
 * Manages connection to MongoDB for images, logs, and reviews
 */

const { MongoClient, GridFSBucket } = require('mongodb');
require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://<username>:<password>@cluster0.fwkn4.mongodb.net/?appName=Cluster0';
const MONGO_DB = process.env.MONGO_DB || 'agrichain';

let db = null;
let client = null;
let gridFSBucket = null;

/**
 * Connect to MongoDB
 */
const connectMongo = async () => {
  try {
    client = new MongoClient(MONGO_URI);

    await client.connect();
    db = client.db(MONGO_DB);
    
    // Initialize GridFS bucket for file storage
    gridFSBucket = new GridFSBucket(db, {
      bucketName: 'product_images'
    });

    console.log('✅ MongoDB connected successfully');
    
    // Create indexes for better query performance
    await createIndexes();
    
    return db;
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

/**
 * Create indexes on collections
 */
const createIndexes = async () => {
  try {
    // Index on delivery_logs for faster order queries
    await db.collection('delivery_logs').createIndex({ orderId: 1 });
    
    // Index on reviews for faster product queries
    await db.collection('reviews').createIndex({ orderId: 1 });
    await db.collection('reviews').createIndex({ userId: 1 });
    
    console.log('✅ MongoDB indexes created');
  } catch (error) {
    console.log('⚠️  Warning: Could not create indexes:', error.message);
  }
};

/**
 * Get MongoDB database instance
 */
const getDB = () => {
  if (!db) {
    throw new Error('Database not initialized. Call connectMongo first.');
  }
  return db;
};

/**
 * Get GridFS bucket for file operations
 */
const getGridFSBucket = () => {
  if (!gridFSBucket) {
    throw new Error('GridFS not initialized. Call connectMongo first.');
  }
  return gridFSBucket;
};

/**
 * Close MongoDB connection
 */
const closeMongo = async () => {
  if (client) {
    await client.close();
    console.log('MongoDB connection closed');
  }
};

module.exports = {
  connectMongo,
  getDB,
  getGridFSBucket,
  closeMongo
};
