/**
 * Bid Routes
 */

const express = require('express');
const router = express.Router();
const {
  getBidsByProduct,
  getRetailerBids,
  getFarmerBids,
  placeBid,
  acceptBid,
  rejectBid,
  cancelBid
} = require('../controllers/bidController');
const { authenticateUser, authorizeRole } = require('../utils/auth');

/**
 * @route   GET /api/bids/product/:productId
 * @desc    Get all bids for a product
 * @access  Private
 */
router.get('/product/:productId', authenticateUser, getBidsByProduct);

/**
 * @route   GET /api/bids/my-bids
 * @desc    Get retailer's bids
 * @access  Private (Retailer only)
 */
router.get('/my-bids', authenticateUser, authorizeRole('retailer'), getRetailerBids);

/**
 * @route   GET /api/bids/received
 * @desc    Get farmer's received bids
 * @access  Private (Farmer only)
 */
router.get('/received', authenticateUser, authorizeRole('farmer'), getFarmerBids);

/**
 * @route   POST /api/bids
 * @desc    Place a bid on product
 * @access  Private (Retailer only)
 */
router.post('/', authenticateUser, authorizeRole('retailer'), placeBid);

/**
 * @route   POST /api/bids/accept/:bidId
 * @desc    Accept a bid (calls stored procedure)
 * @access  Private (Farmer only)
 */
router.post('/accept/:bidId', authenticateUser, authorizeRole('farmer'), acceptBid);

/**
 * @route   POST /api/bids/reject/:bidId
 * @desc    Reject a bid
 * @access  Private (Farmer only)
 */
router.post('/reject/:bidId', authenticateUser, authorizeRole('farmer'), rejectBid);

/**
 * @route   DELETE /api/bids/:bidId
 * @desc    Cancel a bid
 * @access  Private (Retailer only)
 */
router.delete('/:bidId', authenticateUser, authorizeRole('retailer'), cancelBid);

module.exports = router;
