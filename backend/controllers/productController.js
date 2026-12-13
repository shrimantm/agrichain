/**
 * Product Controller
 * Handles product CRUD operations with PostgreSQL and MongoDB GridFS (images)
 */

const { ObjectId } = require('mongodb');
const { Readable } = require('stream');
const db = require('../config/postgres');
const { getGridFSBucket } = require('../config/mongo');

/**
 * Get all available products
 * GET /api/products
 */
const getAllProducts = async (req, res) => {
  try {
    const { category, minPrice, maxPrice, search } = req.query;

    const conditions = ["p.status = 'available'"];
    const params = [];
    let paramIndex = 1;

    if (category) {
      conditions.push(`p.category = $${paramIndex++}`);
      params.push(category);
    }

    if (minPrice) {
      conditions.push(`p.base_price >= $${paramIndex++}`);
      params.push(parseFloat(minPrice));
    }

    if (maxPrice) {
      conditions.push(`p.base_price <= $${paramIndex++}`);
      params.push(parseFloat(maxPrice));
    }

    if (search) {
      conditions.push(`(p.name ILIKE $${paramIndex} OR p.description ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const sql = `
      SELECT
        p.*,
        COALESCE(u.name, 'Unknown Farmer') AS farmer_name,
        u.phone AS farmer_phone,
        COALESCE((SELECT COUNT(*)::int FROM bids WHERE product_id = p.id AND status = 'pending'), 0) AS active_bids,
        (SELECT MAX(bid_amount) FROM bids WHERE product_id = p.id AND status = 'pending') AS highest_bid
      FROM products p
      JOIN users u ON p.farmer_id = u.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY p.created_at DESC
    `;

    const { rows } = await db.query(sql, params);

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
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

    const { rows } = await db.query(
      `SELECT
        p.*,
        COALESCE(u.name, 'Unknown Farmer') AS farmer_name,
        u.phone AS farmer_phone,
        u.address AS farmer_address,
        COALESCE((SELECT COUNT(*)::int FROM bids WHERE product_id = p.id AND status = 'pending'), 0) AS active_bids,
        (SELECT MAX(bid_amount) FROM bids WHERE product_id = p.id AND status = 'pending') AS highest_bid
      FROM products p
      JOIN users u ON p.farmer_id = u.id
      WHERE p.id = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    res.status(200).json({
      success: true,
      data: rows[0]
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
        message: 'Quantity and base price (in INR) must be positive numbers.'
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

    // Create product in PostgreSQL (INR currency default)
    const { rows } = await db.query(
      `INSERT INTO products (farmer_id, name, description, category, quantity, unit, base_price, currency, image_id, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'INR', $8, 'available')
       RETURNING *`,
      [
        farmerId,
        name,
        description || null,
        category || null,
        parseFloat(quantity),
        unit || 'kg',
        parseFloat(base_price),
        imageId
      ]
    );

    const newProduct = rows[0];
    const farmerResult = await db.query(
      'SELECT name, phone FROM users WHERE id = $1',
      [farmerId]
    );
    if (farmerResult.rows[0]) {
      newProduct.farmer_name = farmerResult.rows[0].name;
      newProduct.farmer_phone = farmerResult.rows[0].phone;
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
    const existingResult = await db.query(
      'SELECT farmer_id FROM products WHERE id = $1',
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    if (existingResult.rows[0].farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own products.'
      });
    }

    // Build parameterized update fields
    const fields = [];
    const values = [];
    let paramIndex = 1;

    if (name) {
      fields.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    if (description !== undefined) {
      fields.push(`description = $${paramIndex++}`);
      values.push(description);
    }
    if (category) {
      fields.push(`category = $${paramIndex++}`);
      values.push(category);
    }
    if (quantity) {
      fields.push(`quantity = $${paramIndex++}`);
      values.push(parseFloat(quantity));
    }
    if (unit) {
      fields.push(`unit = $${paramIndex++}`);
      values.push(unit);
    }
    if (base_price) {
      fields.push(`base_price = $${paramIndex++}`);
      values.push(parseFloat(base_price));
    }
    if (status && ['available', 'removed'].includes(status)) {
      fields.push(`status = $${paramIndex++}`);
      values.push(status);
    }

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update.'
      });
    }

    values.push(id);
    const { rows } = await db.query(
      `UPDATE products
       SET ${fields.join(', ')}, updated_at = NOW()
       WHERE id = $${paramIndex}
       RETURNING *`,
      values
    );

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: rows[0]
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
    const { rows } = await db.query(
      'SELECT farmer_id, image_id FROM products WHERE id = $1',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.'
      });
    }

    const product = rows[0];
    if (product.farmer_id !== farmerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own products.'
      });
    }

    // Delete image from MongoDB GridFS if exists and is a valid ObjectId
    if (product.image_id && ObjectId.isValid(product.image_id)) {
      try {
        const bucket = getGridFSBucket();
        await bucket.delete(new ObjectId(product.image_id));
      } catch (error) {
        console.log('Warning: Could not delete image:', error.message);
      }
    }

    // Delete product (cascade will delete related bids)
    await db.query('DELETE FROM products WHERE id = $1', [id]);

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
 * Get product image from MongoDB GridFS
 * GET /api/products/:id/image
 */
const getProductImage = async (req, res) => {
  try {
    const { id } = req.params;

    const { rows } = await db.query(
      'SELECT image_id FROM products WHERE id = $1',
      [id]
    );

    const product = rows[0];
    if (!product || !product.image_id || !ObjectId.isValid(product.image_id)) {
      return res.status(404).json({
        success: false,
        message: 'Image not found.'
      });
    }

    const bucket = getGridFSBucket();
    const downloadStream = bucket.openDownloadStream(new ObjectId(product.image_id));

    downloadStream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).json({
          success: false,
          message: 'Image not found in storage.'
        });
      }
    });

    downloadStream.on('file', (file) => {
      if (file.contentType) {
        res.set('Content-Type', file.contentType);
      }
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

    const { rows } = await db.query(
      'SELECT * FROM products WHERE farmer_id = $1 ORDER BY created_at DESC',
      [farmerId]
    );

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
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
