/**
 * API Service
 * Axios configuration and API endpoints
 */

import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Create axios instance
const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - Handle errors
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.setItem('openLoginModal', 'true');
      window.location.href = '/';
    }
    return Promise.reject(error.response?.data || error.message);
  }
);

// Auth API
export const authAPI = {
  signup: (data) => api.post('/auth/signup', data),
  login: (data) => api.post('/auth/login', data),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
};

// Products API
export const productsAPI = {
  getAll: (params) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  getImage: (id) => `${API_URL}/api/products/${id}/image`,
  create: (formData) => api.post('/products', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  getFarmerProducts: () => api.get('/products/farmer/my-products'),
};

// Bids API
export const bidsAPI = {
  getByProduct: (productId) => api.get(`/bids/product/${productId}`),
  getMyBids: () => api.get('/bids/my-bids'),
  getReceivedBids: () => api.get('/bids/received'),
  placeBid: (data) => api.post('/bids', data),
  acceptBid: (bidId) => api.post(`/bids/accept/${bidId}`),
  rejectBid: (bidId) => api.post(`/bids/reject/${bidId}`),
  cancelBid: (bidId) => api.delete(`/bids/${bidId}`),
};

// Orders API
export const ordersAPI = {
  getAll: () => api.get('/orders'),
  getById: (id) => api.get(`/orders/${id}`),
  getStats: () => api.get('/orders/stats'),
  fundEscrow: (orderId, data) => api.post(`/orders/${orderId}/fund-escrow`, data),
  releaseEscrow: (orderId, data) => api.post(`/orders/release-escrow/${orderId}`, data),
  refundEscrow: (orderId, data) => api.post(`/orders/refund-escrow/${orderId}`, data),
  fileDispute: (orderId, reason) => api.post(`/orders/${orderId}/dispute`, { reason }),
  updateStatus: (orderId, status) => api.put(`/orders/${orderId}/status`, { order_status: status }),
};

// Admin API
export const adminAPI = {
  getUsers: (params) => api.get('/admin/users', { params }),
  verifyUser: (userId, verified = true) => api.patch(`/admin/users/${userId}/verify`, { verified }),
  getOrders: (params) => api.get('/admin/orders', { params }),
  getDisputes: () => api.get('/admin/disputes'),
  resolveDispute: (orderId, decision, notes) =>
    api.post(`/admin/disputes/${orderId}/resolve`, { decision, notes }),
};

// Delivery API
export const deliveryAPI = {
  getLogs: (orderId) => api.get(`/delivery/${orderId}`),
  getTimeline: (orderId) => api.get(`/delivery/${orderId}/timeline`),
  addLog: (data) => api.post('/delivery', data),
  markComplete: (orderId, data) => api.put(`/delivery/${orderId}/complete`, data),
  addReview: (data) => api.post('/delivery/review', data),
  getFarmerReviews: (farmerId) => api.get(`/delivery/reviews/farmer/${farmerId}`),
};

// Notifications API
export const notificationsAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllAsRead: () => api.patch('/notifications/read-all'),
};

export default api;
