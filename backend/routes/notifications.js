/**
 * Notification Routes
 */

const express = require('express');
const router = express.Router();
const {
  getNotifications,
  markAsRead,
  markAllAsRead
} = require('../controllers/notificationController');
const { authenticateUser } = require('../utils/auth');

router.use(authenticateUser);

/**
 * @route   GET /api/notifications
 * @desc    Fetch logged-in user's notifications and unread count
 * @access  Private
 */
router.get('/', getNotifications);

/**
 * @route   PATCH /api/notifications/read-all
 * @desc    Mark all notifications as read
 * @access  Private
 */
router.patch('/read-all', markAllAsRead);

/**
 * @route   PATCH /api/notifications/:id/read
 * @desc    Mark a single notification as read
 * @access  Private
 */
router.patch('/:id/read', markAsRead);

module.exports = router;
