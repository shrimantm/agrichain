/**
 * Product Controller
 * Handles product CRUD operations with MySQL and MongoDB (images)
 */

const { supabase } = require('../config/supabase');
const { getDB, getGridFSBucket } = require('../config/mongo');
const { Readable } = require('stream');

// Temporary adapter for remaining db.query calls
const db = {
  query: async (sql, params = []) => {
    console.warn('⚠️ Legacy db.query call detected:', sql);
    console.warn('⚠️ This needs to be converted to Supabase');
    throw new Error('Legacy database query not supported. Please use Supabase client.');
  }
};

/**
 * Get all available products
 * GET /api/products
 */
const getAllProducts = async (req, res) => {
  try {
    const { category, minPrice, maxPrice, search } = req.query;

    // Start with base query - get products with farmer info
    let query = supabase
      .from('products')
      .select(`
        *,
        farmer_name:users!farmer_id(name),
        farmer_phone:users!farmer_id(phone)
      `)
      .eq('status', 'available'); // Only show available products

    // Apply filters
    if (category) {
      query = query.eq('category', category);
    }

    if (minPrice) {
      query = query.gte('base_price', parseFloat(minPrice));
    }

    if (maxPrice) {
      query = query.lte('base_price', parseFloat(maxPrice));
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
    }

    // Order by created_at descending
    query = query.order('created_at', { ascending: false });

    const { data: products, error } = await query;

    if (error) {
      console.error('Get products error:', error);
      throw error;
    }

    // Format the data to match expected structure
    const formattedProducts = products?.map(product => ({
      ...product,
      farmer_name: product.farmer_name?.name || 'Unknown Farmer',
      farmer_phone: product.farmer_phone?.phone || null,
      active_bids: 0, // TODO: Count active bids
      highest_bid: null // TODO: Get highest bid
    })) || [];

    res.status(200).json({
      success: true,
      count: formattedProducts.length,
      data: formattedProducts
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching products.',
      error: error.message
    });
  }
};

/**
 * Get single product details
 * GET /api/products/:id
 */
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: product, error } = await supabase
      .from('products')
      .select(`
        *,
        farmer_name:users!farmer_id(name),
        farmer_phone:users!farmer_id(phone)
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      console.error('Get product by ID error:', error);
      throw error;
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    // Format the data
    const formattedProduct = {
      ...product,
      farmer_name: product.farmer_name?.name || 'Unknown Farmer',
      farmer_phone: product.farmer_phone?.phone || null,
      active_bids: 0, // TODO: Count active bids
      highest_bid: null // TODO: Get highest bid
    };

    res.status(200).json({
      success: true,
      data: formattedProduct
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product.',
      error: error.message
    });
  }
};

/**
 * Create new product (Farmer only)
 * POST /api/products
 */
const createProduct = async (req, res) => {
  try {
    const farmerId = req.user.id;
    const { name, description, category, quantity, unit, base_price } = req.body;

    // Validate required fields
    if (!name || !quantity || !base_price) {
      return res.status(400).json({
        success: false,
        message: 'Name, quantity, and base price are required.'
      });
    }

    // Validate numeric fields
    if (isNaN(quantity) || isNaN(base_price) || quantity <= 0 || base_price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Quantity and base price must be positive numbers.'
      });
    }

    // Handle image upload if present
    let imageId = null;
    if (req.file) {
      const bucket = getGridFSBucket();
      const readableStream = new Readable();
      readableStream.push(req.file.buffer);
      readableStream.push(null);

      const uploadStream = bucket.openUploadStream(req.file.originalname, {
        contentType: req.file.mimetype,
        metadata: {
          farmerId,
          uploadDate: new Date()
        }
      });

      readableStream.pipe(uploadStream);

      await new Promise((resolve, reject) => {
        uploadStream.on('finish', () => {
          imageId = uploadStream.id.toString();
          resolve();
        });
        uploadStream.on('error', reject);
      });
    }

    // Create product in Supabase
    const { data: newProduct, error } = await supabase
      .from('products')
      .insert([{
        farmer_id: farmerId,
        name,
        description: description || null,
        category: category || null,
        quantity: parseFloat(quantity),
        unit: unit || 'kg',
        base_price: parseFloat(base_price),
        image_id: imageId,
        status: 'available'
      }])
      .select(`
        *,
        users!farmer_id (name, phone)
      `)
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: newProduct
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating product.',
      error: error.message
    });
  }
};

/**
 * Update product (Farmer only, own products)
 * PUT /api/products/:id
 */
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const farmerId = req.user.id;
    const { name, description, category, quantity, unit, base_price, status } = req.body;

    // Verify product ownership
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('farmer_id')
      .eq('id', id)
      .single();

    if (productError || !product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    if (product.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own products.'
      });
    }

    // Build update data object
    const updateData = {};

    if (name) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (category) updateData.category = category;
    if (quantity) updateData.quantity = parseFloat(quantity);
    if (unit) updateData.unit = unit;
    if (base_price) updateData.base_price = parseFloat(base_price);
    if (status && ['available', 'removed'].includes(status)) {
      updateData.status = status;
    }

    // Add updated timestamp
    updateData.updated_at = new Date().toISOString();

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update.'
      });
    }

    // Update product
    const { data: updatedProduct, error: updateError } = await supabase
      .from('products')
      .update(updateData)
      .eq('id', id)
      .select(`
        *,
        farmer:users!farmer_id(name, phone),
        active_bids:bids!product_id(count),
        highest_bid:bids!product_id(bid_amount)
      `)
      .single();

    if (updateError) {
      throw updateError;
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: updatedProduct
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating product.',
      error: error.message
    });
  }
};

/**
 * Delete product (Farmer only, own products)
 * DELETE /api/products/:id
 */
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const farmerId = req.user.id;

    // Verify product ownership
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('farmer_id, image_id')
      .eq('id', id)
      .single();

    if (productError || !product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    if (product.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own products.'
      });
    }

    // Delete image from MongoDB if exists
    if (product.image_id) {
      try {
        const bucket = getGridFSBucket();
        await bucket.delete(product.image_id);
      } catch (error) {
        console.log('Warning: Could not delete image:', error.message);
      }
    }

    // Delete product (cascade will delete related bids)
    const { error: deleteError } = await supabase
      .from('products')
      .delete()
      .eq('id', id);

    if (deleteError) {
      throw deleteError;
    }

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully.'
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting product.',
      error: error.message
    });
  }
};

/**
 * Get product image
 * GET /api/products/:id/image
 */
const getProductImage = async (req, res) => {
  try {
    const { id } = req.params;

    // Get image_id from product
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('image_id')
      .eq('id', id)
      .single();

    if (productError || !product || !product.image_id) {
      return res.status(404).json({
        success: false,
        message: 'Image not found.'
      });
    }

    const bucket = getGridFSBucket();
    const downloadStream = bucket.openDownloadStream(product.image_id);

    downloadStream.on('error', () => {
      res.status(404).json({
        success: false,
        message: 'Image not found in storage.'
      });
    });

    downloadStream.on('file', (file) => {
      res.set('Content-Type', file.contentType);
    });

    downloadStream.pipe(res);
  } catch (error) {
    console.error('Get image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching image.',
      error: error.message
    });
  }
};

/**
 * Get farmer's products
 * GET /api/products/farmer/my-products
 */
const getFarmerProducts = async (req, res) => {
  try {
    const farmerId = req.user.id;

    const { data: products, error } = await supabase
      .from('products')
      .select('*')
      .eq('farmer_id', farmerId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      count: products?.length || 0,
      data: products || []
    });
  } catch (error) {
    console.error('Get farmer products error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching farmer products.',
      error: error.message
    });
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductImage,
  getFarmerProducts
};
