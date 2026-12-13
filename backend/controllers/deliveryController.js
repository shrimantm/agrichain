/**
 * Delivery Controller
 * Handles delivery tracking and reviews synchronized between PostgreSQL and MongoDB
 */

const { getDB } = require('../config/mongo');
const db = require('../config/postgres');
const { emitToOrder } = require('../config/socket');
const { createNotification } = require('../utils/notifications');

/**
 * Map free-form or structured delivery status text to PostgreSQL orders.status
 */
const mapDeliveryStatusToOrderStatus = (statusText) => {
  if (!statusText) return null;
  const normalized = statusText.toLowerCase().trim();
  if (normalized === 'delivered' || normalized.includes('delivered')) return 'DELIVERED';
  if (normalized === 'out_for_delivery' || normalized.includes('out for delivery')) return 'OUT_FOR_DELIVERY';
  if (normalized === 'dispatched' || normalized.includes('dispatch') || normalized.includes('picked')) return 'DISPATCHED';
  if (normalized === 'in_transit' || normalized.includes('transit') || normalized.includes('shipped')) return 'IN_TRANSIT';
  if (normalized.includes('cancel')) return 'CANCELLED';
  return null;
};

/**
 * Get delivery logs and relational status for an order
 * GET /api/delivery/:orderId
 */
const getDeliveryLogs = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const { rows: orders } = await db.query(
      'SELECT farmer_id, retailer_id, status AS order_status, payment_status AS escrow_status, tracking_id FROM orders WHERE id = $1',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (userRole !== 'admin' && Number(order.farmer_id) !== Number(userId) && Number(order.retailer_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    const mongodb = getDB();
    const deliveryLogs = await mongodb
      .collection('delivery_logs')
      .find({ orderId: parseInt(orderId, 10) })
      .sort({ timestamp: 1 })
      .toArray();

    res.status(200).json({
      success: true,
      orderStatus: order.order_status,
      escrowStatus: order.escrow_status,
      trackingId: order.tracking_id,
      count: deliveryLogs.length,
      data: deliveryLogs
    });
  } catch (error) {
    console.error('Get delivery logs error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching delivery logs.',
      error: error.message
    });
  }
};

/**
 * Add delivery update (Ordering Farmer only; requires HELD escrow)
 * POST /api/delivery
 */
const addDeliveryLog = async (req, res) => {
  try {
    const { orderId, status, location, notes, vehicle_number, tracking_note } = req.body;
    const userId = req.user.id;

    if (!orderId || !status || !location) {
      return res.status(400).json({
        success: false,
        message: 'Order ID, status, and location are required.'
      });
    }

    const { rows: orders } = await db.query(
      'SELECT farmer_id, retailer_id, status AS order_status, payment_status FROM orders WHERE id = $1',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (Number(order.farmer_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only the owning farmer can add delivery updates.'
      });
    }

    if (order.payment_status === 'ESCROW_PENDING') {
      return res.status(400).json({
        success: false,
        message: 'Escrow must be funded by the retailer before dispatching.'
      });
    }

    if (order.payment_status === 'DISPUTED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update delivery while order is DISPUTED.'
      });
    }

    if (['COMPLETED', 'CANCELLED'].includes(order.order_status)) {
      return res.status(400).json({
        success: false,
        message: `Order is already ${order.order_status}.`
      });
    }

    // Synchronize relational order status in PostgreSQL
    let syncedOrderStatus = order.order_status;
    const targetOrderStatus = mapDeliveryStatusToOrderStatus(status);
    if (targetOrderStatus && order.order_status !== targetOrderStatus) {
      const { rows: fnRows } = await db.query(
        'SELECT * FROM update_order_status($1, $2)',
        [parseInt(orderId, 10), targetOrderStatus]
      );
      if (fnRows[0]?.update_order_status?.success) {
        syncedOrderStatus = targetOrderStatus;
      }
    }

    const mongodb = getDB();
    const deliveryLog = {
      orderId: parseInt(orderId, 10),
      status,
      location,
      notes: notes || tracking_note || '',
      vehicle_number: vehicle_number || '',
      tracking_note: tracking_note || '',
      orderStatus: syncedOrderStatus,
      timestamp: new Date(),
      updatedBy: userId
    };

    const result = await mongodb
      .collection('delivery_logs')
      .insertOne(deliveryLog);

    deliveryLog._id = result.insertedId;

    emitToOrder(orderId, 'delivery:updated', {
      orderId: Number(orderId),
      orderStatus: syncedOrderStatus,
      log: deliveryLog
    });

    await createNotification({
      recipientId: order.retailer_id,
      senderId: userId,
      role: 'retailer',
      type: 'DELIVERY_UPDATED',
      title: 'Delivery Update',
      message: `Order #${orderId} status updated to ${status}`,
      link: `/delivery/${orderId}`
    });

    res.status(201).json({
      success: true,
      message: 'Delivery log added successfully.',
      orderStatus: syncedOrderStatus,
      data: deliveryLog
    });
  } catch (error) {
    console.error('Add delivery log error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding delivery log.',
      error: error.message
    });
  }
};

/**
 * Mark delivery as complete (Ordering Farmer only; requires HELD escrow)
 * PUT /api/delivery/:orderId/complete
 */
const markDeliveryComplete = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const { location, notes, vehicle_number } = req.body || {};

    const { rows: orders } = await db.query(
      'SELECT farmer_id, retailer_id, status AS order_status, payment_status FROM orders WHERE id = $1',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (Number(order.farmer_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only the owning farmer can mark delivery as complete.'
      });
    }

    if (order.payment_status !== 'HELD') {
      return res.status(400).json({
        success: false,
        message: 'Escrow must be HELD before marking delivery complete.'
      });
    }

    const { rows: fnRows } = await db.query(
      'SELECT * FROM update_order_status($1, $2)',
      [parseInt(orderId, 10), 'DELIVERED']
    );

    const fnResult = fnRows[0]?.update_order_status;
    if (!fnResult || !fnResult.success) {
      return res.status(400).json({
        success: false,
        message: fnResult?.message || 'Error updating order status.'
      });
    }

    const mongodb = getDB();
    const finalLog = {
      orderId: parseInt(orderId, 10),
      status: 'Delivered',
      location: location || 'Destination',
      notes: notes || 'Delivery completed successfully',
      vehicle_number: vehicle_number || '',
      orderStatus: 'DELIVERED',
      timestamp: new Date(),
      updatedBy: userId,
      isComplete: true
    };

    const insertRes = await mongodb.collection('delivery_logs').insertOne(finalLog);
    finalLog._id = insertRes.insertedId;

    emitToOrder(orderId, 'delivery:updated', {
      orderId: Number(orderId),
      orderStatus: 'DELIVERED',
      log: finalLog
    });

    await createNotification({
      recipientId: order.retailer_id,
      senderId: userId,
      role: 'retailer',
      type: 'DELIVERY_UPDATED',
      title: 'Order Delivered',
      message: `Order #${orderId} status updated to Delivered`,
      link: `/delivery/${orderId}`
    });

    res.status(200).json({
      success: true,
      message: 'Delivery marked as complete.',
      orderStatus: 'DELIVERED',
      data: finalLog
    });
  } catch (error) {
    console.error('Mark delivery complete error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking delivery complete.',
      error: error.message
    });
  }
};

/**
 * Get delivery tracking timeline
 * GET /api/delivery/:orderId/timeline
 */
const getDeliveryTimeline = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const { rows: orders } = await db.query(
      'SELECT farmer_id, retailer_id, status AS order_status, payment_status AS escrow_status, tracking_id, created_at FROM orders WHERE id = $1',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (userRole !== 'admin' && Number(order.farmer_id) !== Number(userId) && Number(order.retailer_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    const mongodb = getDB();
    const deliveryLogs = await mongodb
      .collection('delivery_logs')
      .find({ orderId: parseInt(orderId, 10) })
      .sort({ timestamp: 1 })
      .toArray();

    const timeline = [
      {
        status: 'Order Created',
        timestamp: order.created_at,
        location: 'AgriChain Marketplace',
        notes: 'Bid accepted and order initialized'
      },
      ...deliveryLogs.map(log => ({
        status: log.status,
        timestamp: log.timestamp,
        location: log.location,
        notes: log.notes,
        vehicle_number: log.vehicle_number || ''
      }))
    ];

    res.status(200).json({
      success: true,
      orderStatus: order.order_status,
      escrowStatus: order.escrow_status,
      trackingId: order.tracking_id,
      timeline
    });
  } catch (error) {
    console.error('Get delivery timeline error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching delivery timeline.',
      error: error.message
    });
  }
};

/**
 * Add review after order completion (Ordering Retailer only; requires COMPLETED order)
 * POST /api/delivery/review
 */
const addReview = async (req, res) => {
  try {
    const { orderId, rating, comment } = req.body;
    const userId = req.user.id;

    if (!orderId || !rating) {
      return res.status(400).json({
        success: false,
        message: 'Order ID and rating are required.'
      });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5.'
      });
    }

    const { rows: orders } = await db.query(
      'SELECT retailer_id, farmer_id, product_id, status AS order_status FROM orders WHERE id = $1',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (Number(order.retailer_id) !== Number(userId)) {
      return res.status(403).json({
        success: false,
        message: 'Only the ordering retailer can submit a review.'
      });
    }

    if (order.order_status !== 'COMPLETED') {
      return res.status(400).json({
        success: false,
        message: 'Can only review completed orders after escrow release.'
      });
    }

    const mongodb = getDB();
    const existingReview = await mongodb
      .collection('reviews')
      .findOne({ orderId: parseInt(orderId, 10), userId });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: 'You have already reviewed this order.'
      });
    }

    const review = {
      orderId: parseInt(orderId, 10),
      farmerId: order.farmer_id,
      productId: order.product_id,
      userId,
      rating: parseInt(rating, 10),
      comment: comment || '',
      created_at: new Date()
    };

    const result = await mongodb.collection('reviews').insertOne(review);
    review._id = result.insertedId;

    res.status(201).json({
      success: true,
      message: 'Review added successfully.',
      data: review
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding review.',
      error: error.message
    });
  }
};

/**
 * Get reviews for farmer
 * GET /api/delivery/reviews/farmer/:farmerId
 */
const getFarmerReviews = async (req, res) => {
  try {
    const { farmerId } = req.params;

    const { rows: orders } = await db.query(
      'SELECT id FROM orders WHERE farmer_id = $1',
      [farmerId]
    );

    const orderIds = orders.map(order => order.id);

    if (orderIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        averageRating: '0.0',
        data: []
      });
    }

    const mongodb = getDB();
    const reviews = await mongodb
      .collection('reviews')
      .find({ orderId: { $in: orderIds } })
      .sort({ created_at: -1 })
      .toArray();

    const avgRating = reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;

    res.status(200).json({
      success: true,
      count: reviews.length,
      averageRating: avgRating.toFixed(1),
      data: reviews
    });
  } catch (error) {
    console.error('Get farmer reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reviews.',
      error: error.message
    });
  }
};

module.exports = {
  getDeliveryLogs,
  getDeliveryStatus: getDeliveryLogs,
  addDeliveryLog,
  addDeliveryUpdate: addDeliveryLog,
  markDeliveryComplete,
  completeDelivery: markDeliveryComplete,
  getDeliveryTimeline,
  addReview,
  getFarmerReviews
};
