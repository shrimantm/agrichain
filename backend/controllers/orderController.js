/**
 * Order Controller
 * Handles post-acceptance order lifecycle, escrow state machine, and disputes
 */

const db = require('../config/postgres');
const { isOwnerOrAdmin } = require('../utils/auth');
const { emitToOrder } = require('../config/socket');
const { createNotification, formatINR } = require('../utils/notifications');

const VALID_ORDER_STATUSES = [
  'ORDER_CREATED',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED'
];

/**
 * Get all orders for current user (or all orders for admin)
 * GET /api/orders
 */
const getAllOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const whereClause =
      userRole === 'admin'
        ? ''
        : userRole === 'farmer'
          ? 'WHERE o.farmer_id = $1'
          : 'WHERE o.retailer_id = $1';
    const params = userRole === 'admin' ? [] : [userId];

    const { rows } = await db.query(
      `SELECT
        o.id,
        o.product_id,
        o.farmer_id,
        o.retailer_id,
        o.bid_id,
        o.total_amount AS amount,
        o.total_amount,
        o.escrow_amount,
        COALESCE(o.currency, 'INR') AS currency,
        o.quantity,
        o.status AS order_status,
        o.payment_status AS escrow_status,
        o.delivery_address,
        o.tracking_id,
        o.dispute_status,
        o.dispute_reason,
        o.disputed_by,
        o.disputed_at,
        o.created_at,
        o.updated_at,
        COALESCE(p.name, 'Unknown Product') AS product_name,
        p.unit AS product_unit,
        p.image_id,
        COALESCE(f.name, 'Unknown Farmer') AS farmer_name,
        COALESCE(f.phone, 'N/A') AS farmer_phone,
        COALESCE(r.name, 'Unknown Retailer') AS retailer_name,
        COALESCE(r.phone, 'N/A') AS retailer_phone,
        r.address AS retailer_address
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
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching orders.',
      error: error.message
    });
  }
};

/**
 * Get single order details (including escrow ledger entries)
 * GET /api/orders/:id
 */
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const accessFilter =
      userRole === 'admin' ? 'o.id = $1' : 'o.id = $1 AND (o.farmer_id = $2 OR o.retailer_id = $2)';
    const params = userRole === 'admin' ? [id] : [id, userId];

    const { rows } = await db.query(
      `SELECT
        o.id,
        o.product_id,
        o.farmer_id,
        o.retailer_id,
        o.bid_id,
        o.total_amount AS amount,
        o.total_amount,
        o.escrow_amount,
        COALESCE(o.currency, 'INR') AS currency,
        o.quantity,
        o.status AS order_status,
        o.payment_status AS escrow_status,
        o.delivery_address,
        o.tracking_id,
        o.dispute_status,
        o.dispute_reason,
        o.disputed_by,
        o.disputed_at,
        o.created_at,
        o.updated_at,
        COALESCE(p.name, 'Unknown Product') AS product_name,
        p.unit AS product_unit,
        p.image_id,
        COALESCE(f.name, 'Unknown Farmer') AS farmer_name,
        COALESCE(f.phone, 'N/A') AS farmer_phone,
        COALESCE(r.name, 'Unknown Retailer') AS retailer_name,
        COALESCE(r.phone, 'N/A') AS retailer_phone,
        r.address AS retailer_address
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users f ON o.farmer_id = f.id
      JOIN users r ON o.retailer_id = r.id
      WHERE ${accessFilter}`,
      params
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or access denied.'
      });
    }

    const ledgerRes = await db.query(
      `SELECT et.*, u.name AS actor_name, u.role AS actor_role
       FROM escrow_transactions et
       LEFT JOIN users u ON et.actor_id = u.id
       WHERE et.order_id = $1
       ORDER BY et.created_at ASC`,
      [id]
    );

    res.status(200).json({
      success: true,
      data: {
        ...rows[0],
        escrow_transactions: ledgerRes.rows
      }
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching order.',
      error: error.message
    });
  }
};

/**
 * Fund/lock escrow for an ORDER_CREATED / ESCROW_PENDING order (Ordering Retailer only)
 * POST /api/orders/:orderId/fund-escrow
 */
const fundEscrow = async (req, res) => {
  const client = await db.getClient();
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const paymentMethod = req.body?.payment_method || 'UPI';

    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT id, farmer_id, retailer_id, escrow_amount, status, payment_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = rows[0];
    if (Number(order.retailer_id) !== Number(userId)) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'Only the ordering buyer can fund escrow for this order.'
      });
    }

    if (order.payment_status === 'HELD') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Escrow is already funded and held.'
      });
    }

    if (order.payment_status !== 'ESCROW_PENDING') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Cannot fund escrow in ${order.payment_status} status.`
      });
    }

    await client.query(
      "UPDATE orders SET payment_status = 'HELD', updated_at = NOW() WHERE id = $1",
      [orderId]
    );

    await client.query(
      `INSERT INTO escrow_transactions (order_id, actor_id, action, amount, currency, previous_status, new_status, notes)
       VALUES ($1, $2, 'HELD', $3, 'INR', 'ESCROW_PENDING', 'HELD', $4)`,
      [orderId, userId, order.escrow_amount, req.body?.notes || `Escrow funded via ${paymentMethod}`]
    );

    await client.query('COMMIT');

    emitToOrder(orderId, 'escrow:updated', {
      orderId: Number(orderId),
      escrow_status: 'HELD',
      order_status: order.status,
      escrow_amount: order.escrow_amount
    });

    await createNotification({
      recipientId: order.farmer_id,
      senderId: userId,
      role: 'farmer',
      type: 'ESCROW_FUNDED',
      title: 'Escrow Funded',
      message: `Escrow funded for Order #${orderId} — ready for dispatch`,
      link: `/delivery/${orderId}`
    });

    res.status(200).json({
      success: true,
      message: 'Escrow funded successfully in INR (₹).',
      data: {
        order_id: order.id,
        escrow_amount: order.escrow_amount,
        currency: 'INR',
        order_status: order.status,
        escrow_status: 'HELD'
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Fund escrow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error funding escrow.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * Release escrow (Ordering Retailer or Admin confirmation) - Calls PL/pgSQL release_escrow_payment
 * POST /api/orders/:orderId/release-escrow
 */
const releaseEscrow = async (req, res) => {
  const client = await db.getClient();
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const notes = req.body?.notes || null;

    await client.query('BEGIN');

    const orderResult = await client.query(
      'SELECT farmer_id, retailer_id, payment_status, status, dispute_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orderResult.rows[0];

    if (userRole !== 'admin' && Number(order.retailer_id) !== Number(userId)) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'Only the ordering buyer or an admin can confirm delivery and release escrow.'
      });
    }

    const { rows } = await client.query(
      'SELECT * FROM release_escrow_payment($1, $2, $3, $4)',
      [parseInt(orderId, 10), userId, notes, userRole === 'admin']
    );

    const fnResult = rows[0]?.release_escrow_payment;
    if (!fnResult || !fnResult.success) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Unable to release escrow.'
      });
    }

    await client.query('COMMIT');

    const newDisputeStatus = order.dispute_status === 'open' ? 'resolved_release' : order.dispute_status;

    emitToOrder(orderId, 'escrow:updated', {
      orderId: Number(orderId),
      escrow_status: 'RELEASED',
      order_status: 'COMPLETED',
      dispute_status: newDisputeStatus
    });

    await createNotification({
      recipientId: order.farmer_id,
      senderId: userId,
      role: 'farmer',
      type: 'ESCROW_RELEASED',
      title: 'Escrow Payment Released',
      message: `Payment of ${formatINR(fnResult.data.amount_released)} released to your account for Order #${orderId}`,
      link: `/delivery/${orderId}`
    });

    res.status(200).json({
      success: true,
      message: fnResult.message,
      data: fnResult.data
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Release escrow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error releasing escrow.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * File a dispute on a HELD escrow order (Ordering Retailer only)
 * POST /api/orders/:orderId/dispute
 */
const fileDispute = async (req, res) => {
  const client = await db.getClient();
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A dispute reason is required.'
      });
    }

    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT id, farmer_id, retailer_id, escrow_amount, status, payment_status, dispute_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = rows[0];
    if (Number(order.retailer_id) !== Number(userId)) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'Only the ordering buyer can file a dispute for this order.'
      });
    }

    if (order.payment_status !== 'HELD') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Disputes can only be filed while funds are HELD in escrow.'
      });
    }

    if (order.dispute_status === 'open') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'A dispute is already open for this order.'
      });
    }

    const updated = await client.query(
      `UPDATE orders
       SET payment_status = 'DISPUTED',
           dispute_status = 'open',
           dispute_reason = $1,
           disputed_by = $2,
           disputed_at = NOW(),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, status AS order_status, payment_status AS escrow_status, dispute_status, dispute_reason, disputed_at`,
      [reason.trim(), userId, orderId]
    );

    await client.query(
      `INSERT INTO escrow_transactions (order_id, actor_id, action, amount, currency, previous_status, new_status, notes)
       VALUES ($1, $2, 'DISPUTED', $3, 'INR', 'HELD', 'DISPUTED', $4)`,
      [orderId, userId, order.escrow_amount, `Dispute raised: ${reason.trim()}`]
    );

    await client.query('COMMIT');

    emitToOrder(orderId, 'escrow:updated', {
      orderId: Number(orderId),
      escrow_status: 'DISPUTED',
      dispute_status: 'open',
      dispute_reason: updated.rows[0].dispute_reason
    });

    await createNotification({
      recipientId: order.farmer_id,
      senderId: userId,
      role: 'farmer',
      type: 'DISPUTE_RAISED',
      title: 'Dispute Raised',
      message: `Dispute raised on Order #${orderId}`,
      link: `/delivery/${orderId}`
    });

    res.status(200).json({
      success: true,
      message: 'Dispute filed successfully. Payout frozen pending admin review.',
      data: updated.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('File dispute error:', error);
    res.status(500).json({
      success: false,
      message: 'Error filing dispute.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * Refund escrow (Admin or Farmer cancellation) - Calls PL/pgSQL refund_escrow_payment
 * POST /api/orders/:orderId/refund-escrow
 */
const refundEscrow = async (req, res) => {
  const client = await db.getClient();
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const reason = req.body?.reason || req.body?.notes || null;

    await client.query('BEGIN');

    const { rows: orderRows } = await client.query(
      'SELECT id, farmer_id, retailer_id, payment_status, dispute_status FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );

    if (orderRows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orderRows[0];

    if (userRole !== 'admin' && Number(order.farmer_id) !== Number(userId)) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'Only an admin or the owning farmer can refund this order.'
      });
    }

    const { rows } = await client.query(
      'SELECT * FROM refund_escrow_payment($1, $2, $3)',
      [parseInt(orderId, 10), userId, reason]
    );

    const fnResult = rows[0]?.refund_escrow_payment;
    if (!fnResult || !fnResult.success) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Unable to refund escrow.'
      });
    }

    await client.query('COMMIT');

    const newDisputeStatus = order.dispute_status === 'open' ? 'resolved_refund' : order.dispute_status;

    emitToOrder(orderId, 'escrow:updated', {
      orderId: Number(orderId),
      escrow_status: 'REFUNDED',
      order_status: 'CANCELLED',
      dispute_status: newDisputeStatus
    });

    res.status(200).json({
      success: true,
      message: fnResult.message,
      data: fnResult.data
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Refund escrow error:', error);
    res.status(500).json({
      success: false,
      message: 'Error refunding escrow.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * Update order status - Calls PL/pgSQL update_order_status
 * PUT /api/orders/:orderId/status
 */
const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const rawStatus = req.body.order_status || req.body.status;
    const newStatus = rawStatus ? String(rawStatus).toUpperCase() : '';
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!VALID_ORDER_STATUSES.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status.'
      });
    }

    const orderResult = await db.query(
      'SELECT farmer_id, retailer_id FROM orders WHERE id = $1',
      [orderId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orderResult.rows[0];
    if (
      userRole !== 'admin' &&
      !isOwnerOrAdmin(req.user, order.farmer_id, false) &&
      !isOwnerOrAdmin(req.user, order.retailer_id, false)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    if (userRole === 'farmer' && newStatus === 'COMPLETED') {
      return res.status(403).json({
        success: false,
        message: 'Only buyer escrow confirmation or admin can mark an order COMPLETED.'
      });
    }
    if (userRole === 'retailer' && !['DELIVERED', 'CANCELLED'].includes(newStatus)) {
      return res.status(403).json({
        success: false,
        message: 'Retailers can only confirm delivery or request cancellation.'
      });
    }

    const { rows: fnRows } = await db.query(
      'SELECT * FROM update_order_status($1, $2)',
      [parseInt(orderId, 10), newStatus]
    );

    const fnResult = fnRows[0]?.update_order_status;
    if (!fnResult || !fnResult.success) {
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Error updating order status.'
      });
    }

    const { rows: updatedRows } = await db.query(
      `SELECT
        o.*,
        o.total_amount AS amount,
        COALESCE(o.currency, 'INR') AS currency,
        o.status AS order_status,
        o.payment_status AS escrow_status,
        p.name AS product_name,
        f.name AS farmer_name,
        r.name AS retailer_name
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users f ON o.farmer_id = f.id
      JOIN users r ON o.retailer_id = r.id
      WHERE o.id = $1`,
      [orderId]
    );

    emitToOrder(orderId, 'delivery:updated', {
      orderId: Number(orderId),
      orderStatus: newStatus
    });

    res.status(200).json({
      success: true,
      message: fnResult.message,
      data: updatedRows[0]
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating order status.',
      error: error.message
    });
  }
};

/**
 * Get order statistics for dashboard
 * GET /api/orders/stats
 */
const getOrderStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    const whereClause =
      userRole === 'admin'
        ? ''
        : userRole === 'farmer'
          ? 'WHERE farmer_id = $1'
          : 'WHERE retailer_id = $1';
    const params = userRole === 'admin' ? [] : [userId];

    const { rows: orders } = await db.query(
      `SELECT total_amount, status, payment_status FROM orders ${whereClause}`,
      params
    );

    const totalOrders = orders.length;
    const totalAmount = orders.reduce((sum, order) => sum + (parseFloat(order.total_amount) || 0), 0);

    const statusCounts = {};
    orders.forEach(order => {
      const status = order.status || 'ORDER_CREATED';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    const paymentCounts = {};
    orders.forEach(order => {
      const paymentStatus = order.payment_status || 'ESCROW_PENDING';
      paymentCounts[paymentStatus] = (paymentCounts[paymentStatus] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      data: {
        totalOrders,
        totalAmount,
        currency: 'INR',
        ordersByStatus: statusCounts,
        paymentByStatus: paymentCounts
      }
    });
  } catch (error) {
    console.error('Get order stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching order statistics.',
      error: error.message
    });
  }
};

module.exports = {
  getAllOrders,
  getOrders: getAllOrders,
  getOrderById,
  fundEscrow,
  releaseEscrow,
  refundEscrow,
  fileDispute,
  updateOrderStatus,
  getOrderStats
};
