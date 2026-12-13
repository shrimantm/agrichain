/**
 * Socket.IO Client Helper
 * Manages reusable connection and room subscriptions for users, products, and orders
 */

import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

let socketInstance = null;

export const getSocket = () => {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        cb({ token: localStorage.getItem('token') || '' });
      }
    });

    socketInstance.on('connect', () => {
      try {
        const savedUser = localStorage.getItem('user');
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed?.id) {
            socketInstance.emit('join:user', { userId: Number(parsed.id) });
          }
        }
      } catch {
        // ignore invalid localStorage JSON
      }
    });
  }
  return socketInstance;
};

/**
 * Re-authenticate socket after login or logout
 */
export const refreshSocketAuth = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance.connect();
  }
};

export const joinUserRoom = (userId) => {
  if (!userId) return;
  const socket = getSocket();
  socket.emit('join:user', { userId: Number(userId) });
};

export const joinProductRoom = (productId) => {
  if (!productId) return;
  const socket = getSocket();
  socket.emit('join:product', { productId: Number(productId) });
};

export const leaveProductRoom = (productId) => {
  if (!productId || !socketInstance) return;
  socketInstance.emit('leave:product', { productId: Number(productId) });
};

export const joinOrderRoom = (orderId) => {
  if (!orderId) return;
  const socket = getSocket();
  socket.emit('join:order', { orderId: Number(orderId) });
};

export const leaveOrderRoom = (orderId) => {
  if (!orderId || !socketInstance) return;
  socketInstance.emit('leave:order', { orderId: Number(orderId) });
};
