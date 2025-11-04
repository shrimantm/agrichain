/**
 * Delivery Controller
 * Handles delivery tracking using MongoDB
 */

const { getDB } = require('../config/mongo');
const { supabase } = require('../config/supabase');

/**
 * Get delivery logs for an order
 * GET /api/delivery/:orderId
 */
const getDeliveryLogs = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    // Verify user has access to this order
    const [orders] = await db.query(
      'SELECT farmer_id, retailer_id FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (order.farmer_id !== userId && order.retailer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    // Get delivery logs from MongoDB
    const mongodb = getDB();
    const deliveryLogs = await mongodb
      .collection('delivery_logs')
      .find({ orderId: parseInt(orderId) })
      .sort({ timestamp: 1 })
      .toArray();

    res.status(200).json({
      success: true,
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
 * Add delivery update
 * POST /api/delivery
 */
const addDeliveryLog = async (req, res) => {
  try {
    const { orderId, status, location, notes } = req.body;
    const userId = req.user.id;

    // Validate required fields
    if (!orderId || !status || !location) {
      return res.status(400).json({
        success: false,
        message: 'Order ID, status, and location are required.'
      });
    }

    // Verify order exists and user is farmer
    const [orders] = await db.query(
      'SELECT farmer_id, retailer_id FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    // Only farmer can add delivery updates
    if (order.farmer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the farmer can add delivery updates.'
      });
    }

    // Create delivery log in MongoDB
    const mongodb = getDB();
    const deliveryLog = {
      orderId: parseInt(orderId),
      status,
      location,
      notes: notes || '',
      timestamp: new Date(),
      updatedBy: userId
    };

    const result = await mongodb
      .collection('delivery_logs')
      .insertOne(deliveryLog);

    deliveryLog._id = result.insertedId;

    res.status(201).json({
      success: true,
      message: 'Delivery log added successfully.',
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
 * Mark delivery as complete
 * PUT /api/delivery/:orderId/complete
 */
const markDeliveryComplete = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const { location, notes } = req.body;

    // Verify order exists and user is farmer
    const [orders] = await db.query(
      'SELECT farmer_id, order_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (order.farmer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the farmer can mark delivery as complete.'
      });
    }

    // Add final delivery log in MongoDB
    const mongodb = getDB();
    const finalLog = {
      orderId: parseInt(orderId),
      status: 'Delivered',
      location: location || 'Destination',
      notes: notes || 'Delivery completed successfully',
      timestamp: new Date(),
      updatedBy: userId,
      isComplete: true
    };

    await mongodb.collection('delivery_logs').insertOne(finalLog);

    // Update order status in MySQL
    await db.query(
      'UPDATE orders SET order_status = "delivered", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [orderId]
    );

    res.status(200).json({
      success: true,
      message: 'Delivery marked as complete.',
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

    // Verify user has access to this order
    const [orders] = await db.query(
      'SELECT farmer_id, retailer_id, order_status, created_at FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (order.farmer_id !== userId && order.retailer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    // Get delivery logs from MongoDB
    const mongodb = getDB();
    const deliveryLogs = await mongodb
      .collection('delivery_logs')
      .find({ orderId: parseInt(orderId) })
      .sort({ timestamp: 1 })
      .toArray();

    // Create timeline
    const timeline = [
      {
        status: 'Order Created',
        timestamp: order.created_at,
        location: 'System',
        notes: 'Order has been placed'
      },
      ...deliveryLogs.map(log => ({
        status: log.status,
        timestamp: log.timestamp,
        location: log.location,
        notes: log.notes
      }))
    ];

    res.status(200).json({
      success: true,
      orderStatus: order.order_status,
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
 * Add review after delivery (MongoDB)
 * POST /api/delivery/review
 */
const addReview = async (req, res) => {
  try {
    const { orderId, rating, comment } = req.body;
    const userId = req.user.id;

    // Validate required fields
    if (!orderId || !rating) {
      return res.status(400).json({
        success: false,
        message: 'Order ID and rating are required.'
      });
    }

    // Validate rating
    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5.'
      });
    }

    // Verify order exists and is delivered
    const [orders] = await db.query(
      'SELECT retailer_id, order_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    // Only retailer can add review
    if (order.retailer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the retailer can add a review.'
      });
    }

    // Check if order is delivered
    if (order.order_status !== 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Can only review delivered orders.'
      });
    }

    // Check if review already exists
    const mongodb = getDB();
    const existingReview = await mongodb
      .collection('reviews')
      .findOne({ orderId: parseInt(orderId), userId });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: 'You have already reviewed this order.'
      });
    }

    // Create review in MongoDB
    const review = {
      orderId: parseInt(orderId),
      userId,
      rating: parseInt(rating),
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

    // Get all orders for farmer
    const [orders] = await db.query(
      'SELECT id FROM orders WHERE farmer_id = ?',
      [farmerId]
    );

    const orderIds = orders.map(order => order.id);

    if (orderIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: []
      });
    }

    // Get reviews from MongoDB
    const mongodb = getDB();
    const reviews = await mongodb
      .collection('reviews')
      .find({ orderId: { $in: orderIds } })
      .sort({ created_at: -1 })
      .toArray();

    // Calculate average rating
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
  addDeliveryLog,
  markDeliveryComplete,
  getDeliveryTimeline,
  addReview,
  getFarmerReviews
};
