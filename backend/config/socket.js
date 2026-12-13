/**
 * Socket.IO Configuration & Room Management
 * Handles real-time rooms for product bidding and order delivery/escrow tracking
 */

const { Server } = require('socket.io');
const { verifyToken } = require('../utils/auth');
const db = require('./postgres');

let io = null;

const getAllowedOrigins = () => {
  const configured = process.env.CORS_ORIGIN || process.env.FRONTEND_URL;
  const defaults = ['http://localhost:5173', 'http://127.0.0.1:5173'];
  if (!configured) return defaults;
  return Array.from(
    new Set([
      ...configured.split(',').map((origin) => origin.trim()).filter(Boolean),
      ...defaults
    ])
  );
};

/**
 * Attach Socket.IO server to Node HTTP server
 */
const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true
    }
  });

  // Decode JWT from handshake if present
  io.use((socket, next) => {
    const rawAuth = socket.handshake.auth?.token || socket.handshake.headers?.authorization;
    if (rawAuth) {
      const token = rawAuth.startsWith('Bearer ') ? rawAuth.split(' ')[1] : rawAuth;
      const decoded = verifyToken(token);
      if (decoded) {
        socket.user = decoded;
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }

    socket.on('join:user', (payload, ack) => {
      const requestedId = typeof payload === 'object' ? payload?.userId : payload;
      if (!socket.user || Number(requestedId) !== Number(socket.user.id)) {
        if (typeof ack === 'function') ack({ ok: false, message: 'Unauthorized user room' });
        return;
      }
      const room = `user:${socket.user.id}`;
      socket.join(room);
      if (typeof ack === 'function') ack({ ok: true, room });
    });

    socket.on('join:product', (payload, ack) => {
      const productId = typeof payload === 'object' ? payload?.productId : payload;
      if (!productId) {
        if (typeof ack === 'function') ack({ ok: false, message: 'productId is required' });
        return;
      }
      const room = `product:${productId}`;
      socket.join(room);
      if (typeof ack === 'function') ack({ ok: true, room });
    });

    socket.on('leave:product', (payload) => {
      const productId = typeof payload === 'object' ? payload?.productId : payload;
      if (productId) {
        socket.leave(`product:${productId}`);
      }
    });

    socket.on('join:order', async (payload, ack) => {
      const orderId = typeof payload === 'object' ? payload?.orderId : payload;
      if (!orderId) {
        if (typeof ack === 'function') ack({ ok: false, message: 'orderId is required' });
        return;
      }

      if (!socket.user) {
        if (typeof ack === 'function') ack({ ok: false, message: 'Authentication required' });
        return;
      }

      try {
        const { rows } = await db.query(
          'SELECT farmer_id, retailer_id FROM orders WHERE id = $1',
          [orderId]
        );
        if (rows.length === 0) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Order not found' });
          return;
        }

        const order = rows[0];
        const isAllowed =
          socket.user.role === 'admin' ||
          Number(order.farmer_id) === Number(socket.user.id) ||
          Number(order.retailer_id) === Number(socket.user.id);

        if (!isAllowed) {
          if (typeof ack === 'function') ack({ ok: false, message: 'Access denied' });
          return;
        }

        const room = `order:${orderId}`;
        socket.join(room);
        if (typeof ack === 'function') ack({ ok: true, room });
      } catch (error) {
        if (typeof ack === 'function') ack({ ok: false, message: error.message });
      }
    });

    socket.on('leave:order', (payload) => {
      const orderId = typeof payload === 'object' ? payload?.orderId : payload;
      if (orderId) {
        socket.leave(`order:${orderId}`);
      }
    });
  });

  return io;
};

/**
 * Get active Socket.IO instance (or null if not yet initialized)
 */
const getIO = () => io;

/**
 * Broadcast an event to a product bidding room
 */
const emitToProduct = (productId, event, data) => {
  if (io && productId) {
    io.to(`product:${productId}`).emit(event, data);
  }
};

/**
 * Broadcast an event to an order tracking/escrow room
 */
const emitToOrder = (orderId, event, data) => {
  if (io && orderId) {
    io.to(`order:${orderId}`).emit(event, data);
  }
};

/**
 * Broadcast an event to a specific user's notification room
 */
const emitToUser = (userId, event, data) => {
  if (io && userId) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToProduct,
  emitToOrder,
  emitToUser,
  getAllowedOrigins
};
