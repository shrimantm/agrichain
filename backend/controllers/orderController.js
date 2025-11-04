/**
 * Order Controller
 * Handles order operations and escrow management
 */

const { supabase } = require('../config/supabase');

// Temporary database adapter for MySQL calls (TODO: Convert to Supabase)
const db = {
  query: async (query, params) => {
    console.warn('Legacy MySQL query detected:', query);
    console.warn('TODO: Convert to Supabase. Returning empty result for now.');
    return [[]]; // Return empty result to prevent crashes
  }
};

/**
 * Get all orders for current user
 * GET /api/orders
 */
const getAllOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let ordersQuery;
    if (userRole === 'farmer') {
      ordersQuery = supabase
        .from('orders')
        .select(`
          *,
          bid:bids!bid_id(*),
          product:products!product_id(*),
          retailer:users!retailer_id(name, email, phone)
        `)
        .eq('farmer_id', userId)
        .order('created_at', { ascending: false });
    } else {
      ordersQuery = supabase
        .from('orders')
        .select(`
          *,
          bid:bids!bid_id(*),
          product:products!product_id(*),
          farmer:users!farmer_id(name, email, phone)
        `)
        .eq('retailer_id', userId)
        .order('created_at', { ascending: false });
    }

    const { data: orders, error } = await ordersQuery;

    if (error) {
      throw error;
    }

    // Debug logging
    console.log('🔍 getAllOrders - Raw orders from Supabase:', JSON.stringify(orders, null, 2));
    console.log('🔍 getAllOrders - Orders count:', orders?.length || 0);
    console.log('🔍 getAllOrders - User role:', userRole);
    console.log('🔍 getAllOrders - User ID:', userId);

    // Transform the data to match frontend expectations
    const transformedOrders = orders?.map(order => ({
      id: order.id,
      product_id: order.product_id,
      farmer_id: order.farmer_id,
      retailer_id: order.retailer_id,
      bid_id: order.bid_id,
      amount: order.total_amount, // Use total_amount from schema
      quantity: order.quantity,
      order_status: order.status, // Map 'status' to 'order_status' for frontend
      escrow_status: order.payment_status, // Map 'payment_status' to 'escrow_status' for frontend
      created_at: order.created_at,
      // Add flattened data for easier frontend access
      product_name: order.product?.name || 'Unknown Product',
      farmer_name: order.farmer?.name || 'Unknown Farmer',
      farmer_phone: order.farmer?.phone || 'N/A',
      retailer_name: order.retailer?.name || 'Unknown Retailer',
      retailer_phone: order.retailer?.phone || 'N/A'
    })) || [];

    console.log('🔍 getAllOrders - Transformed orders:', JSON.stringify(transformedOrders, null, 2));

    res.status(200).json({
      success: true,
      count: transformedOrders?.length || 0,
      data: transformedOrders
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
 * Get single order details
 * GET /api/orders/:id
 */
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [orders] = await db.query(
      'SELECT * FROM order_details WHERE id = ? AND (farmer_id = ? OR retailer_id = ?)',
      [id, userId, userId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or access denied.'
      });
    }

    res.status(200).json({
      success: true,
      data: orders[0]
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
 * Release escrow (Farmer only) - Calls MySQL stored procedure
 * POST /api/orders/release-escrow/:orderId
 */
const releaseEscrow = async (req, res) => {
  try {
    const { orderId } = req.params;
    const farmerId = req.user.id;

    // Verify order exists and belongs to farmer
    const [orders] = await db.query(
      'SELECT farmer_id, escrow_status, order_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (order.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only release escrow for your own orders.'
      });
    }

    if (order.escrow_status !== 'held') {
      return res.status(400).json({
        success: false,
        message: 'Escrow is not in held status.'
      });
    }

    // Call stored procedure release_escrow
    const [result] = await db.query('CALL release_escrow(?)', [orderId]);

    // Result contains the escrow release details
    const escrowInfo = result[0][0];

    res.status(200).json({
      success: true,
      message: escrowInfo.message,
      data: escrowInfo
    });
  } catch (error) {
    console.error('Release escrow error:', error);
    
    // Handle MySQL errors from stored procedure
    if (error.sqlState === '45000') {
      return res.status(400).json({
        success: false,
        message: error.sqlMessage
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error releasing escrow.',
      error: error.message
    });
  }
};

/**
 * Refund escrow (Admin/Farmer) - Calls MySQL stored procedure
 * POST /api/orders/refund-escrow/:orderId
 */
const refundEscrow = async (req, res) => {
  try {
    const { orderId } = req.params;
    const farmerId = req.user.id;

    // Verify order exists and belongs to farmer
    const [orders] = await db.query(
      'SELECT farmer_id, escrow_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.'
      });
    }

    const order = orders[0];

    if (order.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only refund escrow for your own orders.'
      });
    }

    if (order.escrow_status !== 'held') {
      return res.status(400).json({
        success: false,
        message: 'Escrow is not in held status.'
      });
    }

    // Call stored procedure refund_escrow
    const [result] = await db.query('CALL refund_escrow(?)', [orderId]);

    // Result contains the refund details
    const refundInfo = result[0][0];

    res.status(200).json({
      success: true,
      message: refundInfo.message,
      data: refundInfo
    });
  } catch (error) {
    console.error('Refund escrow error:', error);
    
    // Handle MySQL errors from stored procedure
    if (error.sqlState === '45000') {
      return res.status(400).json({
        success: false,
        message: error.sqlMessage
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error refunding escrow.',
      error: error.message
    });
  }
};

/**
 * Update order status
 * PUT /api/orders/:orderId/status
 */
const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { order_status } = req.body;
    const userId = req.user.id;

    // Validate status
    const validStatuses = ['pending', 'in_transit', 'delivered', 'cancelled'];
    if (!validStatuses.includes(order_status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status.'
      });
    }

    // Verify order exists and user is involved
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

    // Update order status
    await db.query(
      'UPDATE orders SET order_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [order_status, orderId]
    );

    // Get updated order
    const [updatedOrder] = await db.query(
      'SELECT * FROM order_details WHERE id = ?',
      [orderId]
    );

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      data: updatedOrder[0]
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

    const userField = userRole === 'farmer' ? 'farmer_id' : 'retailer_id';

    // Get all orders for the user
    const { data: orders, error } = await supabase
      .from('orders')
      .select('*')
      .eq(userField, userId);

    if (error) {
      throw error;
    }

    // Calculate statistics
    const totalOrders = orders?.length || 0;
    const totalAmount = orders?.reduce((sum, order) => sum + (parseFloat(order.total_amount) || 0), 0) || 0;

    // Count by status
    const statusCounts = {};
    orders?.forEach(order => {
      const status = order.status || 'pending';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    // Count by payment status  
    const paymentCounts = {};
    orders?.forEach(order => {
      const paymentStatus = order.payment_status || 'pending';
      paymentCounts[paymentStatus] = (paymentCounts[paymentStatus] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      data: {
        totalOrders: totalOrders,
        totalAmount: totalAmount,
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
  getOrderById,
  releaseEscrow,
  refundEscrow,
  updateOrderStatus,
  getOrderStats
};
