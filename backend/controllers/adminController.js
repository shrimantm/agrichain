/**
 * Admin Controller
 * Platform-wide order/dispute oversight, escrow arbitration, and user verification
 */

const db = require('../config/postgres');
const { emitToOrder } = require('../config/socket');
const { createNotification, formatINR } = require('../utils/notifications');

/**
 * List all users (Admin only)
 * GET /api/admin/users
 */
const getAllUsers = async (req, res) => {
  try {
    const { role, verified } = req.query;
    const conditions = [];
    const params = [];
    let paramIndex = 1;

    if (role) {
      conditions.push(`role = $${paramIndex++}`);
      params.push(role);
    }
    if (verified !== undefined) {
      conditions.push(`is_verified = $${paramIndex++}`);
      params.push(verified === 'true');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await db.query(
      `SELECT id, email, name, role, phone, address, is_verified, verified_at, created_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC`,
      params
    );

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Admin get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users.',
      error: error.message
    });
  }
};

/**
 * Verify or unverify a user account (Admin only)
 * PATCH /api/admin/users/:userId/verify
 */
const verifyUserAccount = async (req, res) => {
  try {
    const { userId } = req.params;
    const adminId = req.user.id;
    const verified = req.body?.verified !== undefined ? Boolean(req.body.verified) : true;

    const { rows } = await db.query(
      `UPDATE users
       SET
         is_verified = $1,
         verified_at = CASE WHEN $1 THEN NOW() ELSE NULL END,
         verified_by = CASE WHEN $1 THEN $2::integer ELSE NULL END,
         updated_at = NOW()
       WHERE id = $3
       RETURNING id, email, name, role, phone, address, is_verified, verified_at`,
      [verified, adminId, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    res.status(200).json({
      success: true,
      message: `User account ${verified ? 'verified' : 'unverified'} successfully.`,
      data: rows[0]
    });
  } catch (error) {
    console.error('Admin verify user error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user verification status.',
      error: error.message
    });
  }
};

/**
 * Get all platform orders or filter by dispute status (Admin only)
 * GET /api/admin/orders
 */
const getPlatformOrders = async (req, res) => {
  try {
    const { dispute_status } = req.query;
    const params = [];
    const whereClause = dispute_status ? 'WHERE o.dispute_status = $1' : '';
    if (dispute_status) params.push(dispute_status);

    const { rows } = await db.query(
      `SELECT
        o.*,
        o.total_amount AS amount,
        o.status AS order_status,
        o.payment_status AS escrow_status,
        p.name AS product_name,
        f.name AS farmer_name,
        f.email AS farmer_email,
        r.name AS retailer_name,
        r.email AS retailer_email
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users f ON o.farmer_id = f.id
      JOIN users r ON o.retailer_id = r.id
      ${whereClause}
      ORDER BY o.created_at DESC`,
      params
    );

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Admin get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching platform orders.',
      error: error.message
    });
  }
};

/**
 * Get all disputed orders (Admin only)
 * GET /api/admin/disputes
 */
const getDisputes = async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT
        o.*,
        o.total_amount AS amount,
        o.status AS order_status,
        o.payment_status AS escrow_status,
        p.name AS product_name,
        f.name AS farmer_name,
        r.name AS retailer_name
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users f ON o.farmer_id = f.id
      JOIN users r ON o.retailer_id = r.id
      WHERE o.dispute_status != 'none'
      ORDER BY o.disputed_at DESC NULLS LAST, o.created_at DESC`
    );

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Admin get disputes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching disputes.',
      error: error.message
    });
  }
};

/**
 * Arbitrate a disputed escrow (Admin only): force release to farmer or refund to retailer
 * POST /api/admin/disputes/:orderId/resolve
 */
const resolveDispute = async (req, res) => {
  const client = await db.getClient();
  try {
    const { orderId } = req.params;
    const adminId = req.user.id;
    const { decision, notes } = req.body;

    if (!['release', 'refund'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be 'release' or 'refund'."
      });
    }

    await client.query('BEGIN');

    const orderResult = await client.query(
      'SELECT id, farmer_id, retailer_id, payment_status, dispute_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const sql =
      decision === 'release'
        ? 'SELECT * FROM release_escrow_payment($1, $2, $3, TRUE) AS fn_result'
        : 'SELECT * FROM refund_escrow_payment($1, $2, $3) AS fn_result';

    const { rows } = await client.query(sql, [
      parseInt(orderId, 10),
      adminId,
      notes || `Admin dispute arbitration: ${decision}`
    ]);

    const fnResult = rows[0]?.fn_result;
    if (!fnResult || !fnResult.success) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Unable to arbitrate dispute.'
      });
    }

    await client.query('COMMIT');

    const targetOrder = orderResult.rows[0];
    emitToOrder(orderId, 'escrow:updated', {
      orderId: Number(orderId),
      escrow_status: decision === 'release' ? 'RELEASED' : 'REFUNDED',
      order_status: decision === 'release' ? 'COMPLETED' : 'CANCELLED',
      dispute_status: decision === 'release' ? 'resolved_release' : 'resolved_refund'
    });

    if (decision === 'release') {
      await createNotification({
        recipientId: targetOrder.farmer_id,
        senderId: adminId,
        role: 'farmer',
        type: 'ESCROW_RELEASED',
        title: 'Dispute Resolved — Escrow Released',
        message: `Payment of ${formatINR(fnResult.data.amount_released)} released to your account for Order #${orderId}`,
        link: `/delivery/${orderId}`
      });
    }

    res.status(200).json({
      success: true,
      message: fnResult.message,
      data: fnResult.data
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Resolve dispute error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resolving dispute.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

module.exports = {
  getAllUsers,
  verifyUserAccount,
  getPlatformOrders,
  getDisputes,
  resolveDispute
};
