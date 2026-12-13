/**
 * Product Routes
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductImage,
  getFarmerProducts
} = require('../controllers/productController');
const { authenticateUser, authorizeRole, authorizeOwnership } = require('../utils/auth');

// Configure multer for file upload (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG and PNG are allowed.'));
    }
  }
});

/**
 * @route   GET /api/products
 * @desc    Get all available products (with filters)
 * @access  Public
 */
router.get('/', getAllProducts);

/**
 * @route   GET /api/products/farmer/my-products
 * @desc    Get farmer's own products
 * @access  Private (Farmer only)
 */
router.get('/farmer/my-products', authenticateUser, authorizeRole('farmer'), getFarmerProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Get single product details
 * @access  Public
 */
router.get('/:id', getProductById);

/**
 * @route   GET /api/products/:id/image
 * @desc    Get product image
 * @access  Public
 */
router.get('/:id/image', getProductImage);

/**
 * @route   POST /api/products
 * @desc    Create new product (with image upload)
 * @access  Private (Farmer only)
 */
router.post('/', authenticateUser, authorizeRole('farmer'), upload.single('image'), createProduct);

/**
 * @route   PUT /api/products/:id
 * @desc    Update product
 * @access  Private (Farmer only, own products)
 */
router.put(
  '/:id',
  authenticateUser,
  authorizeRole('farmer'),
  authorizeOwnership({ table: 'products', ownerColumn: 'farmer_id', idParam: 'id', resourceName: 'Product', allowAdmin: false }),
  updateProduct
);

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete product
 * @access  Private (Farmer only, own products)
 */
router.delete(
  '/:id',
  authenticateUser,
  authorizeRole('farmer'),
  authorizeOwnership({ table: 'products', ownerColumn: 'farmer_id', idParam: 'id', resourceName: 'Product', allowAdmin: false }),
  deleteProduct
);

module.exports = router;
