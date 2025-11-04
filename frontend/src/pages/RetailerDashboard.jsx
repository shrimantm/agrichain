import { useState, useEffect } from 'react';
import { productsAPI, bidsAPI, ordersAPI } from '../services/api';
import ProductCard from '../components/ProductCard';
import APIDebugger from '../components/APIDebugger';

const RetailerDashboard = ({ user }) => {
  const [products, setProducts] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, []);
  
  useEffect(() => {
    console.log('📊 Products state changed:', products);
  }, [products]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('🔄 Loading retailer dashboard data...');
      
      // Load each API separately to handle failures gracefully
      let productsData, bidsData, ordersData, statsData;
      
      // Load products (essential)
      try {
        productsData = await productsAPI.getAll();
        console.log('📦 Products API Response:', productsData);
        console.log('🏷️ Products data array:', productsData.data);
        console.log('📊 Products count:', productsData.data?.length || 0);
        setProducts(productsData.data || []);
      } catch (error) {
        console.error('❌ Products API Error:', error);
        setProducts([]);
      }
      
      // Load bids (optional - can fail)
      try {
        bidsData = await bidsAPI.getMyBids();
        setMyBids(bidsData.data || []);
      } catch (error) {
        console.error('❌ Bids API Error:', error);
        setMyBids([]);
        setError('Error fetching bids.');
      }
      
      // Load orders (optional - can fail)
      try {
        console.log('📋 Calling orders API...');
        ordersData = await ordersAPI.getAll();
        console.log('📋 Orders API Response:', ordersData);
        console.log('📋 Orders data array:', ordersData.data);
        console.log('📋 Orders count:', ordersData.data?.length || 0);
        setMyOrders(ordersData.data || []);
      } catch (error) {
        console.error('❌ Orders API Error:', error);
        console.error('❌ Orders Error details:', error?.response);
        console.error('❌ Orders Error message:', error?.message);
        setMyOrders([]);
      }
      
      // Load stats (optional - can fail)
      try {
        statsData = await ordersAPI.getStats();
        setStats(statsData.data);
      } catch (error) {
        console.error('❌ Stats API Error:', error);
        setStats(null);
      }
      
      console.log('✅ State updated - products:', productsData?.data || []);
    } catch (error) {
      console.error('❌ Critical error loading data:', error);
      console.error('❌ Error details:', error?.response || error);
      console.error('❌ Error stack:', error?.stack);
      setError('Critical error loading dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBid = async (bidId) => {
    if (!confirm('Cancel this bid?')) return;
    
    try {
      await bidsAPI.cancelBid(bidId);
      alert('Bid cancelled successfully');
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to cancel bid');
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  console.log('🔍 Current products state:', products);
  console.log('🔍 Search query:', searchQuery);
  console.log('🔍 Filtered products:', filteredProducts);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <APIDebugger />
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Retailer Dashboard - {user.name}
      </h1>
      
      {/* Debug Button */}
      <div className="mb-4">
        <button 
          onClick={() => {
            console.log('🧪 Manual API Test');
            loadData();
          }}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          🔄 Reload Data (Debug)
        </button>
        <span className="ml-4 text-sm text-gray-600">
          Products in state: {products.length} | Filtered: {filteredProducts.length}
        </span>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Orders</h3>
            <p className="text-3xl font-bold text-primary-600">{stats.totalOrders}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Spending</h3>
            <p className="text-3xl font-bold text-red-600">${stats.totalAmount?.toFixed(2) || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">My Bids</h3>
            <p className="text-3xl font-bold text-blue-600">{myBids.length}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Pending Bids</h3>
            <p className="text-3xl font-bold text-orange-600">
              {myBids.filter((b) => b.status === 'pending').length}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 border-b">
        <div className="flex space-x-4">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'products'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            Browse Products
          </button>
          <button
            onClick={() => setActiveTab('bids')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'bids'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            My Bids
          </button>
          <button
            onClick={() => {
              console.log('🖱️ Clicking My Orders tab');
              console.log('🖱️ Current myOrders state:', myOrders);
              setActiveTab('orders');
            }}
            className={`px-4 py-2 font-medium ${
              activeTab === 'orders'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            My Orders
          </button>
        </div>
      </div>

      {/* Products Tab */}
      {activeTab === 'products' && (
        <div>
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              ❌ Error: {error}
            </div>
          )}
          
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              <p className="mt-2 text-gray-600">Loading products...</p>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {!loading && filteredProducts.length === 0 && products.length === 0 && (
                <div className="text-center py-12 text-gray-600">
                  <div className="text-6xl mb-4">📦</div>
                  <h3 className="text-xl font-semibold mb-2">No products available</h3>
                  <p>No farmers have added products yet.</p>
                </div>
              )}
              
              {!loading && filteredProducts.length === 0 && products.length > 0 && (
                <div className="text-center py-12 text-gray-600">
                  <div className="text-6xl mb-4">🔍</div>
                  <h3 className="text-xl font-semibold mb-2">No matching products</h3>
                  <p>Try adjusting your search criteria.</p>
                  <p className="text-sm mt-2">Total products available: {products.length}</p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Bids Tab */}
      {activeTab === 'bids' && (
        <div className="space-y-4">
          {myBids.map((bid) => (
            <div key={bid.id} className="bg-white p-4 rounded-lg shadow">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="font-bold text-lg">{bid.product_name}</h3>
                  <p className="text-sm text-gray-600">Farmer: {bid.farmer_name}</p>
                  <p className="mt-2">
                    Your Bid: <span className="font-bold text-primary-600">${bid.bid_amount}</span> × {bid.quantity_requested}
                  </p>
                  <p className="text-sm text-gray-600">
                    Total: ${(bid.bid_amount * bid.quantity_requested).toFixed(2)}
                  </p>
                  <p className="text-sm mt-2">
                    Status: <span className={`font-semibold ${
                      bid.status === 'accepted' ? 'text-green-600' :
                      bid.status === 'rejected' ? 'text-red-600' :
                      'text-orange-600'
                    }`}>
                      {bid.status.toUpperCase()}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    Placed: {new Date(bid.created_at).toLocaleDateString()}
                  </p>
                </div>
                {bid.status === 'pending' && (
                  <button
                    onClick={() => handleCancelBid(bid.id)}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}

          {myBids.length === 0 && (
            <div className="text-center py-12 text-gray-600">
              You haven't placed any bids yet
            </div>
          )}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {console.log('🔍 DEBUG: Rendering orders tab, myOrders:', myOrders)}
          {console.log('🔍 DEBUG: myOrders length:', myOrders.length)}
          {console.log('🔍 DEBUG: myOrders type:', typeof myOrders)}
          {console.log('🔍 DEBUG: Array.isArray(myOrders):', Array.isArray(myOrders))}
          
          {/* Debug Test Button */}
          <div className="mb-4 p-4 bg-yellow-100 border border-yellow-300 rounded">
            <h3 className="text-lg font-bold mb-2">🔧 Debug Orders API</h3>
            <button
              onClick={async () => {
                try {
                  console.log('🧪 Testing orders API directly...');
                  const response = await ordersAPI.getAll();
                  console.log('🧪 Direct API response:', response);
                  console.log('🧪 Response data:', response.data);
                  alert(`Orders API Test: ${response.data?.length || 0} orders found`);
                } catch (error) {
                  console.error('🧪 Direct API test error:', error);
                  alert(`Orders API Test Error: ${error.message}`);
                }
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Test Orders API
            </button>
          </div>
          
          {myOrders.map((order) => (
            <div key={order.id} className="bg-white p-4 rounded-lg shadow">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="font-bold text-lg">{order.product_name}</h3>
                  <p className="text-sm text-gray-600">Farmer: {order.farmer_name}</p>
                  <p className="text-sm text-gray-600">Phone: {order.farmer_phone}</p>
                  <p className="mt-2">
                    Amount: <span className="font-bold text-primary-600">${order.amount}</span>
                  </p>
                  <p className="text-sm">Quantity: {order.quantity}</p>
                  <div className="mt-2">
                    <p className="text-sm">
                      Order Status: <span className={`font-semibold ${
                        order.order_status === 'delivered' ? 'text-green-600' :
                        order.order_status === 'in_transit' ? 'text-blue-600' :
                        'text-orange-600'
                      }`}>
                        {order.order_status.replace('_', ' ').toUpperCase()}
                      </span>
                    </p>
                    <p className="text-sm">
                      Escrow: <span className={`font-semibold ${
                        order.escrow_status === 'released' ? 'text-green-600' :
                        order.escrow_status === 'held' ? 'text-orange-600' :
                        'text-gray-600'
                      }`}>
                        {order.escrow_status.toUpperCase()}
                      </span>
                    </p>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Ordered: {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>
                <a
                  href={`/delivery/${order.id}`}
                  className="px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
                >
                  Track Delivery
                </a>
              </div>
            </div>
          ))}

          {myOrders.length === 0 && (
            <div className="text-center py-12 text-gray-600">
              You don't have any orders yet
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default RetailerDashboard;
