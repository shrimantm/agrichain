/**
 * Notification Utility
 * Persists notifications in PostgreSQL and emits real-time Socket.IO events
 */

const db = require('../config/postgres');
const { getIO } = require('../config/socket');

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

const formatINR = (amount) => {
  const num = Number(amount);
  return Number.isFinite(num) ? inrFormatter.format(num) : '₹0';
};

/**
 * Persist a notification and broadcast `notification:new` to `user:<recipientId>`
 */
const createNotification = async ({
  io,
  recipientId,
  senderId = null,
  role,
  type,
  title,
  message,
  link = null
}) => {
  if (!recipientId || !type || !title || !message) return null;

  try {
    let recipientRole = role;
    if (!recipientRole) {
      const userRes = await db.query('SELECT role FROM users WHERE id = $1', [recipientId]);
      recipientRole = userRes.rows[0]?.role;
    }

    if (!recipientRole) return null;

    const { rows } = await db.query(
      `INSERT INTO notifications (recipient_id, sender_id, role, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [recipientId, senderId, recipientRole, type, title, message, link]
    );

    const notification = rows[0];
    const socketIO = io || getIO();
    if (socketIO) {
      socketIO.to(`user:${recipientId}`).emit('notification:new', notification);
    }

    return notification;
  } catch (error) {
    console.error('Create notification error:', error.message);
    return null;
  }
};

module.exports = {
  createNotification,
  formatINR
};
