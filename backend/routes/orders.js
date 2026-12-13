/**
 * Order Routes
 */

const express = require('express');
const router = express.Router();
const {
  getAllOrders,
  getOrderById,
  fundEscrow,
  releaseEscrow,
  refundEscrow,
  fileDispute,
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
 * @route   POST /api/orders/:orderId/fund-escrow
 * @desc    Fund/lock escrow for a pending order
 * @access  Private (Retailer only, owning buyer)
 */
router.post('/:orderId/fund-escrow', authenticateUser, authorizeRole('retailer'), fundEscrow);

/**
 * @route   POST /api/orders/:orderId/dispute
 * @desc    File a dispute on an escrowed order
 * @access  Private (Retailer only, owning buyer)
 */
router.post('/:orderId/dispute', authenticateUser, authorizeRole('retailer'), fileDispute);

/**
 * @route   POST /api/orders/:orderId/release-escrow
 * @alias   POST /api/orders/release-escrow/:orderId
 * @desc    Release escrow payment to farmer upon buyer/admin confirmation
 * @access  Private (Retailer or Admin)
 */
router.post('/:orderId/release-escrow', authenticateUser, authorizeRole('retailer', 'admin'), releaseEscrow);
router.post('/release-escrow/:orderId', authenticateUser, authorizeRole('retailer', 'admin'), releaseEscrow);

/**
 * @route   POST /api/orders/:orderId/refund-escrow
 * @alias   POST /api/orders/refund-escrow/:orderId
 * @desc    Refund escrow payment to retailer on cancellation/dispute
 * @access  Private (Farmer, Retailer, or Admin)
 */
router.post('/:orderId/refund-escrow', authenticateUser, authorizeRole('farmer', 'retailer', 'admin'), refundEscrow);
router.post('/refund-escrow/:orderId', authenticateUser, authorizeRole('farmer', 'retailer', 'admin'), refundEscrow);

/**
 * @route   PUT /api/orders/:orderId/status
 * @desc    Update order status
 * @access  Private
 */
router.put('/:orderId/status', authenticateUser, updateOrderStatus);

module.exports = router;
