/**
 * Delivery Routes
 */

const express = require('express');
const router = express.Router();
const {
  getDeliveryLogs,
  addDeliveryLog,
  markDeliveryComplete,
  getDeliveryTimeline,
  addReview,
  getFarmerReviews
} = require('../controllers/deliveryController');
const { authenticateUser, authorizeRole } = require('../utils/auth');

/**
 * @route   GET /api/delivery/:orderId
 * @desc    Get delivery logs for an order
 * @access  Private
 */
router.get('/:orderId', authenticateUser, getDeliveryLogs);

/**
 * @route   GET /api/delivery/:orderId/timeline
 * @desc    Get delivery tracking timeline
 * @access  Private
 */
router.get('/:orderId/timeline', authenticateUser, getDeliveryTimeline);

/**
 * @route   POST /api/delivery
 * @desc    Add delivery update
 * @access  Private (Farmer only)
 */
router.post('/', authenticateUser, authorizeRole('farmer'), addDeliveryLog);

/**
 * @route   PUT /api/delivery/:orderId/complete
 * @desc    Mark delivery as complete
 * @access  Private (Farmer only)
 */
router.put('/:orderId/complete', authenticateUser, authorizeRole('farmer'), markDeliveryComplete);

/**
 * @route   POST /api/delivery/review
 * @desc    Add review after delivery
 * @access  Private (Retailer only)
 */
router.post('/review', authenticateUser, authorizeRole('retailer'), addReview);

/**
 * @route   GET /api/delivery/reviews/farmer/:farmerId
 * @desc    Get reviews for a farmer
 * @access  Public
 */
router.get('/reviews/farmer/:farmerId', getFarmerReviews);

module.exports = router;
