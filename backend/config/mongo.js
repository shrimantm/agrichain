/**
 * MongoDB Database Configuration
 * Manages connection to MongoDB for images (GridFS), delivery logs, and reviews.
 * Reads credentials from root .env.mongo (or backend/.env fallback).
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { MongoClient, GridFSBucket } = require('mongodb');

dotenv.config();

const PLACEHOLDER_TOKENS = [
  'your_mongodb_username',
  'your_mongodb_password',
  '<username>',
  '<password>',
  '<db_username>',
  '<db_password>',
];

const hasRealValue = (val) =>
  Boolean(val && val.trim() && !PLACEHOLDER_TOKENS.some((p) => val.includes(p)));

const resolveMongoConfig = () => {
  if (process.env.USE_LOCAL_DB !== 'true') {
    const candidatePaths = [
      path.resolve(__dirname, '../../.env.mongo'),
      path.resolve(__dirname, '../.env.mongo'),
    ];

    for (const envPath of candidatePaths) {
      if (!fs.existsSync(envPath)) continue;
      const parsed = dotenv.parse(fs.readFileSync(envPath, 'utf8'));
      const dbName = parsed.MONGO_DB || process.env.MONGO_DB || 'agrichain';

      const rawUri = parsed.MONGO_URI || parsed.MONGODB_URI;
      if (hasRealValue(rawUri)) {
        return { uri: rawUri.trim(), dbName, source: path.basename(envPath) };
      }

      if (hasRealValue(parsed.MONGO_USER) && hasRealValue(parsed.MONGO_PASSWORD)) {
        const user = encodeURIComponent(parsed.MONGO_USER.trim());
        const pass = encodeURIComponent(parsed.MONGO_PASSWORD.trim());
        const host = (parsed.MONGO_HOST || 'cluster0.fwkn4.mongodb.net').trim();
        const appName = encodeURIComponent((parsed.MONGO_APP_NAME || 'Cluster0').trim());
        return {
          uri: `mongodb+srv://${user}:${pass}@${host}/?retryWrites=true&w=majority&appName=${appName}`,
          dbName,
          source: path.basename(envPath),
        };
      }
    }
  }

  return {
    uri: process.env.MONGO_URI || process.env.MONGODB_URI || '',
    dbName: process.env.MONGO_DB || 'agrichain',
    source: 'process.env',
  };
};

const getSafeMongoUri = () => {
  const { uri } = resolveMongoConfig();
  if (!uri) return 'Not configured (fill in .env.mongo)';
  return uri.replace(/:[^:@/]*@/, ':****@');
};

let db = null;
let client = null;
let gridFSBucket = null;

/**
 * Connect to MongoDB
 */
const connectMongo = async () => {
  const { uri, dbName, source } = resolveMongoConfig();

  if (!uri) {
    console.error('❌ MongoDB URI not configured. Update MONGO_USER and MONGO_PASSWORD in .env.mongo.');
    process.exit(1);
  }

  try {
    client = new MongoClient(uri);

    await client.connect();
    db = client.db(dbName);

    // Initialize GridFS bucket for file storage
    gridFSBucket = new GridFSBucket(db, {
      bucketName: 'product_images',
    });

    console.log(`✅ MongoDB connected successfully (source: ${source}, db: ${dbName})`);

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
    await db.collection('delivery_logs').createIndex({ orderId: 1 });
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
  closeMongo,
  getSafeMongoUri,
};
