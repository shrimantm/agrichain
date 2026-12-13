/**
 * Debug Products - Test endpoint to check what's in PostgreSQL
 */

const db = require('../config/postgres');

const debugProducts = async (req, res) => {
  try {
    const [countRes, allRes, availableRes] = await Promise.all([
      db.query('SELECT COUNT(*)::int AS total FROM products'),
      db.query('SELECT * FROM products'),
      db.query(
        `SELECT p.*, u.name AS farmer_name, u.phone AS farmer_phone
         FROM products p
         JOIN users u ON p.farmer_id = u.id
         WHERE p.status = 'available'`
      )
    ]);

    res.status(200).json({
      success: true,
      message: 'Debug information retrieved from PostgreSQL',
      data: {
        totalCount: countRes.rows[0]?.total || 0,
        allProducts: allRes.rows.length,
        availableProducts: availableRes.rows.length,
        sampleProduct: availableRes.rows[0] || null
      }
    });
  } catch (error) {
    console.error('❌ Debug error:', error);
    res.status(500).json({
      success: false,
      message: 'Debug failed',
      error: error.message
    });
  }
};

module.exports = { debugProducts };
