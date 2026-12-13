/**
 * Bid Controller
 * Handles bidding operations and PostgreSQL PL/pgSQL function calls
 */

const db = require('../config/postgres');
const { emitToProduct } = require('../config/socket');
const { createNotification, formatINR } = require('../utils/notifications');

/**
 * Normalize bid payload so frontend components receive consistent, flattened fields
 */
const formatBid = (row) => {
  const quantity = parseFloat(row.quantity_requested ?? row.quantity ?? 0);
  const bidAmount = parseFloat(row.bid_amount ?? 0);
  return {
    ...row,
    bid_amount: bidAmount,
    quantity,
    quantity_requested: quantity,
    currency: row.currency || 'INR',
    product_name: row.product_name || 'Unknown Product',
    retailer_name: row.retailer_name || 'Unknown Retailer',
    farmer_name: row.farmer_name || 'Unknown Farmer',
    status: row.status || 'pending'
  };
};

/**
 * Get all bids for a product (scoped by role & ownership)
 * - Owning farmer & admin: all bids on the product
 * - Retailer: only their own bids on the product
 * - Other farmers: empty list (competitor bids are private)
 * GET /api/bids/product/:productId
 */
const getBidsByProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const { id: userId, role: userRole } = req.user;

    const prodRes = await db.query(
      'SELECT farmer_id FROM products WHERE id = $1',
      [productId]
    );

    if (prodRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    const isProductOwner = Number(prodRes.rows[0].farmer_id) === Number(userId);
    const isAdmin = userRole === 'admin';

    if (userRole === 'farmer' && !isProductOwner) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: []
      });
    }

    const whereExtra = !isAdmin && !isProductOwner ? 'AND b.retailer_id = $2' : '';
    const params = !isAdmin && !isProductOwner ? [productId, userId] : [productId];

    const { rows } = await db.query(
      `SELECT
        b.*,
        b.quantity AS quantity_requested,
        u.name AS retailer_name,
        u.email AS retailer_email,
        u.phone AS retailer_phone,
        p.name AS product_name,
        p.category,
        p.base_price,
        f.name AS farmer_name
      FROM bids b
      JOIN users u ON b.retailer_id = u.id
      JOIN products p ON b.product_id = p.id
      JOIN users f ON p.farmer_id = f.id
      WHERE b.product_id = $1 ${whereExtra}
      ORDER BY b.created_at DESC`,
      params
    );

    const formatted = rows.map(formatBid);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    console.error('Get bids error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bids.',
      error: error.message
    });
  }
};

/**
 * Get retailer's bids
 * GET /api/bids/my-bids
 */
const getRetailerBids = async (req, res) => {
  try {
    const retailerId = req.user.id;

    const { rows } = await db.query(
      `SELECT
        b.*,
        b.quantity AS quantity_requested,
        p.name AS product_name,
        p.category,
        p.base_price,
        f.name AS farmer_name,
        u.name AS retailer_name,
        u.phone AS retailer_phone
      FROM bids b
      JOIN products p ON b.product_id = p.id
      JOIN users f ON p.farmer_id = f.id
      JOIN users u ON b.retailer_id = u.id
      WHERE b.retailer_id = $1
      ORDER BY b.created_at DESC`,
      [retailerId]
    );

    const formatted = rows.map(formatBid);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    console.error('Get retailer bids error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bids.',
      error: error.message
    });
  }
};

/**
 * Get farmer's received bids
 * GET /api/bids/received
 */
const getFarmerBids = async (req, res) => {
  try {
    const farmerId = req.user.id;

    const { rows } = await db.query(
      `SELECT
        b.*,
        b.quantity AS quantity_requested,
        p.name AS product_name,
        p.category,
        p.base_price,
        f.name AS farmer_name,
        u.name AS retailer_name,
        u.phone AS retailer_phone
      FROM bids b
      JOIN products p ON b.product_id = p.id
      JOIN users f ON p.farmer_id = f.id
      JOIN users u ON b.retailer_id = u.id
      WHERE p.farmer_id = $1
      ORDER BY b.created_at DESC`,
      [farmerId]
    );

    const formatted = rows.map(formatBid);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    console.error('Get farmer bids error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching bids.',
      error: error.message
    });
  }
};

/**
 * Place a bid on a product (Retailer only)
 * POST /api/bids
 */
const placeBid = async (req, res) => {
  try {
    const retailerId = req.user.id;
    const { product_id, bid_amount, quantity_requested, quantity, message } = req.body;
    const requestedQty = quantity_requested ?? quantity;

    if (!product_id || !bid_amount || !requestedQty) {
      return res.status(400).json({
        success: false,
        message: 'Product ID, bid amount, and quantity are required.'
      });
    }

    if (isNaN(bid_amount) || isNaN(requestedQty) || bid_amount <= 0 || requestedQty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Bid amount (in INR) and quantity must be positive numbers.'
      });
    }

    const productResult = await db.query(
      `SELECT p.id, p.farmer_id, p.name AS product_name, p.quantity, p.base_price, p.status, f.name AS farmer_name
       FROM products p
       JOIN users f ON p.farmer_id = f.id
       WHERE p.id = $1`,
      [product_id]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    const product = productResult.rows[0];

    if (product.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: 'Product is no longer available for bidding.'
      });
    }

    if (parseFloat(requestedQty) > parseFloat(product.quantity)) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.quantity} units available.`
      });
    }

    if (product.farmer_id === retailerId) {
      return res.status(403).json({
        success: false,
        message: 'You cannot bid on your own products.'
      });
    }

    const existingResult = await db.query(
      "SELECT id FROM bids WHERE product_id = $1 AND retailer_id = $2 AND status = 'pending'",
      [product_id, retailerId]
    );

    if (existingResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending bid on this product.'
      });
    }

    const insertResult = await db.query(
      `WITH inserted AS (
         INSERT INTO bids (product_id, retailer_id, bid_amount, quantity, message, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING *
       )
       SELECT
         i.*,
         i.quantity AS quantity_requested,
         p.name AS product_name,
         f.name AS farmer_name,
         u.name AS retailer_name
       FROM inserted i
       JOIN products p ON i.product_id = p.id
       JOIN users f ON p.farmer_id = f.id
       JOIN users u ON i.retailer_id = u.id`,
      [product_id, retailerId, parseFloat(bid_amount), parseFloat(requestedQty), message || null]
    );

    const formattedBid = formatBid(insertResult.rows[0]);

    const statsRes = await db.query(
      "SELECT COUNT(*)::int AS active_bids, MAX(bid_amount) AS highest_bid FROM bids WHERE product_id = $1 AND status = 'pending'",
      [product_id]
    );
    const activeBids = statsRes.rows[0]?.active_bids || 0;
    const highestBid = statsRes.rows[0]?.highest_bid !== null ? parseFloat(statsRes.rows[0].highest_bid) : null;

    emitToProduct(product_id, 'bid:placed', {
      productId: Number(product_id),
      bid: formattedBid,
      active_bids: activeBids,
      highest_bid: highestBid
    });

    await createNotification({
      recipientId: product.farmer_id,
      senderId: retailerId,
      role: 'farmer',
      type: 'BID_PLACED',
      title: 'New Bid Received',
      message: `New bid of ${formatINR(bid_amount)} received on ${product.product_name}`,
      link: `/products/${product_id}`
    });

    res.status(201).json({
      success: true,
      message: 'Bid placed successfully.',
      data: formattedBid
    });
  } catch (error) {
    console.error('Place bid error:', error);
    res.status(500).json({
      success: false,
      message: 'Error placing bid.',
      error: error.message
    });
  }
};

/**
 * Accept a bid (Farmer only) - Calls PL/pgSQL accept_bid_and_create_order inside a transaction
 * POST /api/bids/accept/:bidId
 */
const acceptBid = async (req, res) => {
  const client = await db.getClient();
  try {
    const { bidId } = req.params;
    const farmerId = req.user.id;
    const deliveryAddress = req.body?.delivery_address || null;

    await client.query('BEGIN');

    // Lock and verify bid ownership
    const bidResult = await client.query(
      `SELECT
        b.id, b.product_id, b.retailer_id, b.status, b.quantity, b.bid_amount,
        p.farmer_id, p.name AS product_name,
        u.name AS retailer_name, u.address AS retailer_address
      FROM bids b
      JOIN products p ON b.product_id = p.id
      JOIN users u ON b.retailer_id = u.id
      WHERE b.id = $1
      FOR UPDATE OF b`,
      [bidId]
    );

    if (bidResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    const bid = bidResult.rows[0];

    if (bid.farmer_id !== farmerId) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        success: false,
        message: 'You can only accept bids on your own products.'
      });
    }

    if (bid.status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Bid is not in pending status.'
      });
    }

    // Capture other pending bidders on this product before acceptance rejects them
    const otherPendingRes = await client.query(
      "SELECT retailer_id FROM bids WHERE product_id = $1 AND status = 'pending' AND id != $2",
      [bid.product_id, bidId]
    );
    const rejectedRetailerIds = Array.from(new Set(otherPendingRes.rows.map((r) => r.retailer_id)));

    const { rows } = await client.query(
      'SELECT * FROM accept_bid_and_create_order($1, $2)',
      [parseInt(bidId, 10), deliveryAddress || bid.retailer_address || null]
    );

    const fnResult = rows[0]?.accept_bid_and_create_order;
    if (!fnResult || !fnResult.success) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Unable to accept bid.'
      });
    }

    await client.query('COMMIT');

    const [prodRes, statsRes] = await Promise.all([
      db.query('SELECT quantity, status FROM products WHERE id = $1', [bid.product_id]),
      db.query(
        "SELECT COUNT(*)::int AS active_bids, MAX(bid_amount) AS highest_bid FROM bids WHERE product_id = $1 AND status = 'pending'",
        [bid.product_id]
      )
    ]);

    const prodState = prodRes.rows[0] || {};
    const statsState = statsRes.rows[0] || {};

    emitToProduct(bid.product_id, 'bid:accepted', {
      productId: Number(bid.product_id),
      bidId: fnResult.data.bid_id,
      orderId: fnResult.data.order_id,
      orderAmount: fnResult.data.escrow_amount,
      order_status: 'ORDER_CREATED',
      escrow_status: 'ESCROW_PENDING',
      trackingId: fnResult.data.tracking_id,
      remainingQuantity: prodState.quantity !== undefined ? parseFloat(prodState.quantity) : undefined,
      productStatus: prodState.status || 'sold',
      active_bids: statsState.active_bids || 0,
      highest_bid: statsState.highest_bid !== null && statsState.highest_bid !== undefined
        ? parseFloat(statsState.highest_bid)
        : null
    });

    await Promise.all([
      createNotification({
        recipientId: bid.retailer_id,
        senderId: farmerId,
        role: 'retailer',
        type: 'BID_ACCEPTED',
        title: 'Bid Accepted',
        message: `Your bid of ${formatINR(bid.bid_amount)} on ${bid.product_name} was accepted! Order #${fnResult.data.order_id} created`,
        link: `/delivery/${fnResult.data.order_id}`
      }),
      ...rejectedRetailerIds.map((rId) =>
        createNotification({
          recipientId: rId,
          senderId: farmerId,
          role: 'retailer',
          type: 'BID_REJECTED',
          title: 'Bid Closed',
          message: `Another bid was accepted for ${bid.product_name}`,
          link: `/products/${bid.product_id}`
        })
      )
    ]);

    res.status(200).json({
      success: true,
      message: fnResult.message,
      data: {
        bid_id: fnResult.data.bid_id,
        order_id: fnResult.data.order_id,
        order_amount: fnResult.data.escrow_amount,
        currency: 'INR',
        tracking_id: fnResult.data.tracking_id,
        quantity: parseFloat(bid.quantity),
        quantity_requested: parseFloat(bid.quantity),
        product_name: bid.product_name,
        retailer_name: bid.retailer_name,
        status: 'ORDER_CREATED',
        order_status: 'ORDER_CREATED',
        escrow_status: 'ESCROW_PENDING'
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Accept bid error:', error);
    res.status(500).json({
      success: false,
      message: 'Error accepting bid.',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * Reject a bid (Farmer only)
 * POST /api/bids/reject/:bidId
 */
const rejectBid = async (req, res) => {
  try {
    const { bidId } = req.params;
    const farmerId = req.user.id;

    const { rows } = await db.query(
      `SELECT b.id, b.product_id, b.retailer_id, b.status, p.farmer_id, p.name AS product_name
       FROM bids b
       JOIN products p ON b.product_id = p.id
       WHERE b.id = $1`,
      [bidId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    const bid = rows[0];

    if (bid.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only reject bids on your own products.'
      });
    }

    if (bid.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Bid is not in pending status.'
      });
    }

    await db.query(
      "UPDATE bids SET status = 'rejected', updated_at = NOW() WHERE id = $1",
      [bidId]
    );

    await createNotification({
      recipientId: bid.retailer_id,
      senderId: farmerId,
      role: 'retailer',
      type: 'BID_REJECTED',
      title: 'Bid Declined',
      message: `Your bid on ${bid.product_name} was declined`,
      link: `/products/${bid.product_id}`
    });

    res.status(200).json({
      success: true,
      message: 'Bid rejected successfully.'
    });
  } catch (error) {
    console.error('Reject bid error:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting bid.',
      error: error.message
    });
  }
};

/**
 * Cancel a bid (Retailer only)
 * DELETE /api/bids/:bidId
 */
const cancelBid = async (req, res) => {
  try {
    const { bidId } = req.params;
    const retailerId = req.user.id;

    const { rows } = await db.query(
      'SELECT retailer_id, status FROM bids WHERE id = $1',
      [bidId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    const bid = rows[0];

    if (bid.retailer_id !== retailerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only cancel your own bids.'
      });
    }

    if (bid.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending bids can be cancelled.'
      });
    }

    await db.query('DELETE FROM bids WHERE id = $1', [bidId]);

    res.status(200).json({
      success: true,
      message: 'Bid cancelled successfully.'
    });
  } catch (error) {
    console.error('Cancel bid error:', error);
    res.status(500).json({
      success: false,
      message: 'Error cancelling bid.',
      error: error.message
    });
  }
};

module.exports = {
  getBidsByProduct,
  getRetailerBids,
  getMyBids: getRetailerBids,
  getFarmerBids,
  getReceivedBids: getFarmerBids,
  placeBid,
  acceptBid,
  rejectBid,
  cancelBid
};
