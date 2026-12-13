/**
 * Agrichain Backend Server
 * Main application entry point
 */

const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { connectMongo, closeMongo } = require('./config/mongo');
const { testConnection, closePool } = require('./config/postgres');
const { initSocket, getAllowedOrigins } = require('./config/socket');

// Load environment variables
dotenv.config();

// Import routes
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const bidRoutes = require('./routes/bids');
const orderRoutes = require('./routes/orders');
const deliveryRoutes = require('./routes/delivery');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');

// Initialize Express app & HTTP server
const app = express();
const server = http.createServer(app);
const io = initSocket(server);
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: getAllowedOrigins(),
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Agrichain API is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/bids', bidRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

// Debug route (development only)
if (process.env.NODE_ENV === 'development') {
  const { debugProducts } = require('./controllers/debugController');
  app.get('/api/debug/products', debugProducts);
}

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Agrichain API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      products: '/api/products',
      bids: '/api/bids',
      orders: '/api/orders',
      delivery: '/api/delivery',
      admin: '/api/admin',
      notifications: '/api/notifications'
    },
    documentation: 'See README.md for API documentation'
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.path
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  // Multer file upload errors
  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: 'File upload error',
      error: err.message
    });
  }

  // Default error response
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// Initialize databases and start server
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectMongo();

    // Test PostgreSQL connection
    await testConnection();

    // Start HTTP + Socket.IO server
    server.listen(PORT, () => {
      console.log('='.repeat(50));
      console.log('🌾 Agrichain Backend Server');
      console.log('='.repeat(50));
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🔌 Socket.IO enabled (CORS: ${getAllowedOrigins().join(', ')})`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`📡 API URL: http://localhost:${PORT}`);
      console.log(`🐘 PostgreSQL: ${process.env.PG_HOST || 'localhost'}:${process.env.PG_PORT || 5432}/${process.env.PG_DATABASE || 'agrichain'}`);
      console.log(`🍃 MongoDB: ${process.env.MONGO_URI?.replace(/:[^:@]*@/, ':****@')}`);
      console.log('='.repeat(50));
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Promise Rejection:', err);
  process.exit(1);
});

// Handle SIGTERM and SIGINT
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  io.close();
  await Promise.allSettled([closePool(), closeMongo()]);
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received. Shutting down gracefully...');
  io.close();
  await Promise.allSettled([closePool(), closeMongo()]);
  process.exit(0);
});

// Start the server
startServer();

module.exports = { app, server, io };
