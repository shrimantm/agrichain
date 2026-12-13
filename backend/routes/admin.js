/**
 * Admin Routes
 * Platform oversight, dispute arbitration, and user account verification
 */

const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  verifyUserAccount,
  getPlatformOrders,
  getDisputes,
  resolveDispute
} = require('../controllers/adminController');
const { authenticateUser, authorizeRole } = require('../utils/auth');

router.use(authenticateUser, authorizeRole('admin'));

/**
 * @route   GET /api/admin/users
 * @desc    List platform users
 * @access  Private (Admin only)
 */
router.get('/users', getAllUsers);

/**
 * @route   PATCH /api/admin/users/:userId/verify
 * @desc    Verify or unverify a user account
 * @access  Private (Admin only)
 */
router.patch('/users/:userId/verify', verifyUserAccount);

/**
 * @route   GET /api/admin/orders
 * @desc    View all platform orders
 * @access  Private (Admin only)
 */
router.get('/orders', getPlatformOrders);

/**
 * @route   GET /api/admin/disputes
 * @desc    View all disputed orders
 * @access  Private (Admin only)
 */
router.get('/disputes', getDisputes);

/**
 * @route   POST /api/admin/disputes/:orderId/resolve
 * @desc    Arbitrate disputed escrow (release or refund)
 * @access  Private (Admin only)
 */
router.post('/disputes/:orderId/resolve', resolveDispute);

module.exports = router;
