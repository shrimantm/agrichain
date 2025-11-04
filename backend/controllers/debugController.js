/**
 * Debug Products - Test endpoint to check what's in the database
 */

const { supabase } = require('../config/supabase');

const debugProducts = async (req, res) => {
  try {
    console.log('🔍 Debug: Checking products in database...');
    
    // Test 1: Count total products
    const { count: totalCount, error: countError } = await supabase
      .from('products')
      .select('*', { count: 'exact', head: true });

    console.log(`📊 Total products in database: ${totalCount}`);
    
    if (countError) {
      console.error('Count error:', countError);
    }

    // Test 2: Get all products without filters
    const { data: allProducts, error: allError } = await supabase
      .from('products')
      .select('*');

    console.log('📋 All products:', allProducts);
    
    if (allError) {
      console.error('All products error:', allError);
    }

    // Test 3: Get available products only
    const { data: availableProducts, error: availableError } = await supabase
      .from('products')
      .select('*')
      .eq('status', 'available');

    console.log('✅ Available products:', availableProducts);
    
    if (availableError) {
      console.error('Available products error:', availableError);
    }

    // Test 4: Get products with farmer info
    const { data: productsWithFarmer, error: farmerError } = await supabase
      .from('products')
      .select(`
        *,
        farmer_info:users!farmer_id(name, phone)
      `)
      .eq('status', 'available');

    console.log('👨‍🌾 Products with farmer info:', productsWithFarmer);
    
    if (farmerError) {
      console.error('Products with farmer error:', farmerError);
    }

    res.status(200).json({
      success: true,
      message: 'Debug information logged to console',
      data: {
        totalCount,
        allProducts: allProducts?.length || 0,
        availableProducts: availableProducts?.length || 0,
        productsWithFarmer: productsWithFarmer?.length || 0,
        sampleProduct: productsWithFarmer?.[0] || null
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