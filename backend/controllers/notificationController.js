/**
 * Notification Controller
 * Fetches and updates read state for user notifications
 */

const db = require('../config/postgres');

/**
 * Get logged-in user's notifications sorted newest first + unreadCount
 * GET /api/notifications
 */
const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(parseInt(req.query.limit || '50', 10) || 50, 100);

    const [listRes, unreadRes] = await Promise.all([
      db.query(
        `SELECT * FROM notifications
         WHERE recipient_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [userId, limit]
      ),
      db.query(
        'SELECT COUNT(*)::int AS unread_count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
        [userId]
      )
    ]);

    res.status(200).json({
      success: true,
      count: listRes.rows.length,
      unreadCount: unreadRes.rows[0]?.unread_count || 0,
      data: listRes.rows
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching notifications.',
      error: error.message
    });
  }
};

/**
 * Mark a single notification as read
 * PATCH /api/notifications/:id/read
 */
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const { rows } = await db.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1 AND recipient_id = $2
       RETURNING *`,
      [id, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.'
      });
    }

    const unreadRes = await db.query(
      'SELECT COUNT(*)::int AS unread_count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
      [userId]
    );

    res.status(200).json({
      success: true,
      unreadCount: unreadRes.rows[0]?.unread_count || 0,
      data: rows[0]
    });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking notification as read.',
      error: error.message
    });
  }
};

/**
 * Mark all notifications for the logged-in user as read
 * PATCH /api/notifications/read-all
 */
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id;

    await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND is_read = FALSE',
      [userId]
    );

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      unreadCount: 0
    });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking notifications as read.',
      error: error.message
    });
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead
};
