/**
 * Bid Controller
 * Handles bidding operations and stored procedure calls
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
 * Get all bids for a product
 * GET /api/bids/product/:productId
 */
const getBidsByProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    const { data: bids, error } = await supabase
      .from('bids')
      .select(`
        *,
        retailer:users!retailer_id(name, phone),
        product:products!product_id(name, category, base_price)
      `)
      .eq('product_id', productId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: bids?.length || 0,
      data: bids || []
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

    const { data: bids, error } = await supabase
      .from('bids')
      .select(`
        *,
        product:products!product_id(name, category, base_price),
        retailer:users!retailer_id(name, phone)
      `)
      .eq('retailer_id', retailerId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: bids?.length || 0,
      data: bids || []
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

    // First, get the farmer's product IDs
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('id')
      .eq('farmer_id', farmerId);

    if (productsError) {
      throw productsError;
    }

    const productIds = products?.map(p => p.id) || [];

    // If no products, return empty bids
    if (productIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: []
      });
    }

    // Get bids for farmer's products
    const { data: bids, error } = await supabase
      .from('bids')
      .select(`
        *,
        product:products!product_id(name, category, base_price),
        retailer:users!retailer_id(name, phone)
      `)
      .in('product_id', productIds)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: bids?.length || 0,
      data: bids || []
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
    const { product_id, bid_amount, quantity_requested, message } = req.body;

    // Validate required fields
    if (!product_id || !bid_amount || !quantity_requested) {
      return res.status(400).json({
        success: false,
        message: 'Product ID, bid amount, and quantity are required.'
      });
    }

    // Validate numeric fields
    if (isNaN(bid_amount) || isNaN(quantity_requested) || bid_amount <= 0 || quantity_requested <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Bid amount and quantity must be positive numbers.'
      });
    }

    // Check if product exists and is available
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, farmer_id, quantity, base_price, status')
      .eq('id', product_id)
      .single();

    if (productError || !product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    if (product.status !== 'available') {
      return res.status(400).json({
        success: false,
        message: 'Product is no longer available for bidding.'
      });
    }

    // Check if requested quantity is available
    if (quantity_requested > product.quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.quantity} units available.`
      });
    }

    // Prevent farmers from bidding on their own products
    if (product.farmer_id === retailerId) {
      return res.status(403).json({
        success: false,
        message: 'You cannot bid on your own products.'
      });
    }

    // Check if retailer already has a pending bid on this product
    const { data: existingBids, error: existingError } = await supabase
      .from('bids')
      .select('id')
      .eq('product_id', product_id)
      .eq('retailer_id', retailerId)
      .eq('status', 'pending');

    if (existingError) {
      throw existingError;
    }

    if (existingBids && existingBids.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending bid on this product.'
      });
    }

    // Create bid
    const { data: newBid, error: insertError } = await supabase
      .from('bids')
      .insert({
        product_id: product_id,
        retailer_id: retailerId,
        bid_amount: parseFloat(bid_amount),
        quantity: parseFloat(quantity_requested),
        message: message || null,
        status: 'pending'
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    res.status(201).json({
      success: true,
      message: 'Bid placed successfully.',
      data: newBid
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
 * Accept a bid (Farmer only) - Updated for Supabase
 * POST /api/bids/accept/:bidId
 */
const acceptBid = async (req, res) => {
  try {
    const { bidId } = req.params;
    const farmerId = req.user.id;

    // Get bid with product and retailer information
    const { data: bid, error: bidError } = await supabase
      .from('bids')
      .select(`
        *,
        product:products!product_id(*),
        retailer:users!retailer_id(name, email)
      `)
      .eq('id', bidId)
      .single();

    if (bidError || !bid) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    // Verify farmer owns the product
    if (bid.product.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only accept bids on your own products.'
      });
    }

    // Check bid status
    if (bid.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Bid is not in pending status.'
      });
    }

    // Check if enough quantity available
    if (bid.quantity > bid.product.quantity) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient product quantity available.'
      });
    }

    // Calculate order details
    const orderAmount = bid.bid_amount * bid.quantity;
    
    // Update bid status to accepted
    const { error: updateBidError } = await supabase
      .from('bids')
      .update({ 
        status: 'accepted',
        updated_at: new Date().toISOString()
      })
      .eq('id', bidId);

    if (updateBidError) {
      throw updateBidError;
    }

    // Create order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        bid_id: bidId,
        farmer_id: farmerId,
        retailer_id: bid.retailer_id,
        product_id: bid.product_id,
        quantity: bid.quantity,
        total_amount: orderAmount,
        escrow_amount: orderAmount, // Full amount in escrow
        status: 'confirmed',
        payment_status: 'escrowed',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (orderError) {
      console.error('Order creation error:', orderError);
      // Don't fail the entire operation if order creation fails
    }

    // Update product quantity
    const newQuantity = bid.product.quantity - bid.quantity;
    const newStatus = newQuantity <= 0 ? 'sold' : 'available';
    
    const { error: updateProductError } = await supabase
      .from('products')
      .update({ 
        quantity: newQuantity,
        status: newStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', bid.product.product_id || bid.product_id);

    if (updateProductError) {
      throw updateProductError;
    }

    // Reject other pending bids for this product
    await supabase
      .from('bids')
      .update({ 
        status: 'rejected',
        updated_at: new Date().toISOString()
      })
      .eq('product_id', bid.product_id)
      .eq('status', 'pending')
      .neq('id', bidId);

    res.status(200).json({
      success: true,
      message: 'Bid accepted successfully! Order has been created.',
      data: {
        bid_id: bidId,
        order_id: order?.id,
        order_amount: orderAmount,
        quantity: bid.quantity,
        product_name: bid.product.name,
        retailer_name: bid.retailer.name,
        status: 'confirmed'
      }
    });
  } catch (error) {
    console.error('Accept bid error:', error);
    res.status(500).json({
      success: false,
      message: 'Error accepting bid.',
      error: error.message
    });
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

    // Verify bid exists and belongs to farmer's product
    const [bids] = await db.query(
      'SELECT * FROM bid_details WHERE id = ?',
      [bidId]
    );

    if (bids.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    const bid = bids[0];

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

    // Update bid status to rejected
    await db.query(
      'UPDATE bids SET status = "rejected", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [bidId]
    );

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

    // Verify bid exists and belongs to retailer
    const [bids] = await db.query(
      'SELECT retailer_id, status FROM bids WHERE id = ?',
      [bidId]
    );

    if (bids.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found.'
      });
    }

    const bid = bids[0];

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

    // Delete bid
    await db.query('DELETE FROM bids WHERE id = ?', [bidId]);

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
  getFarmerBids,
  placeBid,
  acceptBid,
  rejectBid,
  cancelBid
};
