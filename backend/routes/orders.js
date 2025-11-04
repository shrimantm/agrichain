/**
 * Order Routes
 */

const express = require('express');
const router = express.Router();
const {
  getAllOrders,
  getOrderById,
  releaseEscrow,
  refundEscrow,
  updateOrderStatus,
  getOrderStats
} = require('../controllers/orderController');
const { authenticateUser, authorizeRole } = require('../utils/auth');

/**
 * @route   GET /api/orders
 * @desc    Get all orders for current user
 * @access  Private
 */
router.get('/', authenticateUser, getAllOrders);

/**
 * @route   GET /api/orders/stats
 * @desc    Get order statistics for dashboard
 * @access  Private
 */
router.get('/stats', authenticateUser, getOrderStats);

/**
 * @route   GET /api/orders/:id
 * @desc    Get single order details
 * @access  Private
 */
router.get('/:id', authenticateUser, getOrderById);

/**
 * @route   POST /api/orders/release-escrow/:orderId
 * @desc    Release escrow payment (calls stored procedure)
 * @access  Private (Farmer only)
 */
router.post('/release-escrow/:orderId', authenticateUser, authorizeRole('farmer'), releaseEscrow);

/**
 * @route   POST /api/orders/refund-escrow/:orderId
 * @desc    Refund escrow payment (calls stored procedure)
 * @access  Private (Farmer only)
 */
router.post('/refund-escrow/:orderId', authenticateUser, authorizeRole('farmer'), refundEscrow);

/**
 * @route   PUT /api/orders/:orderId/status
 * @desc    Update order status
 * @access  Private
 */
router.put('/:orderId/status', authenticateUser, updateOrderStatus);

module.exports = router;
