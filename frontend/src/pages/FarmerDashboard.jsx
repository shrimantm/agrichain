import { useState, useEffect } from 'react';
import { productsAPI, bidsAPI, ordersAPI } from '../services/api';

const FarmerDashboard = ({ user }) => {
  const [products, setProducts] = useState([]);
  const [bids, setBids] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('products');
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    category: '',
    quantity: '',
    unit: 'kg',
    base_price: '',
  });
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      console.log('🌾 Loading farmer dashboard data...');
      
      // Load each API separately to handle failures gracefully
      let productsData, bidsData, ordersData, statsData;
      
      // Load farmer products (essential)
      try {
        console.log('🔍 Current user:', user);
        console.log('🔍 User ID:', user?.id, 'Role:', user?.role);
        console.log('🔍 Calling getFarmerProducts API...');
        
        productsData = await productsAPI.getFarmerProducts();
        console.log('📦 Farmer Products API Response:', productsData);
        console.log('🏷️ Farmer products data array:', productsData.data);
        console.log('📊 Farmer products count:', productsData.data?.length || 0);
        setProducts(productsData.data || []);
      } catch (error) {
        console.error('❌ Farmer Products API Error:', error);
        console.error('❌ Error response:', error?.response);
        console.error('❌ Error message:', error?.message);
        setProducts([]);
      }
      
      // Load other data (optional - can fail)
      try {
        bidsData = await bidsAPI.getReceivedBids();
        setBids(bidsData.data || []);
      } catch (error) {
        console.error('❌ Received Bids API Error:', error);
        setBids([]);
      }
      
      try {
        ordersData = await ordersAPI.getAll();
        setOrders(ordersData.data || []);
      } catch (error) {
        console.error('❌ Orders API Error:', error);
        setOrders([]);
      }
      
      try {
        statsData = await ordersAPI.getStats();
        setStats(statsData.data);
      } catch (error) {
        console.error('❌ Stats API Error:', error);
        setStats(null);
      }
      
      console.log('✅ Farmer dashboard data loaded - products:', productsData?.data || []);
    } catch (error) {
      console.error('❌ Critical error loading farmer dashboard data:', error);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      Object.keys(productForm).forEach((key) => {
        formData.append(key, productForm[key]);
      });
      if (selectedImage) {
        formData.append('image', selectedImage);
      }

      await productsAPI.create(formData);
      alert('Product added successfully!');
      setShowAddProduct(false);
      setProductForm({
        name: '',
        description: '',
        category: '',
        quantity: '',
        unit: 'kg',
        base_price: '',
      });
      setSelectedImage(null);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to add product');
    }
  };

  const handleAcceptBid = async (bidId) => {
    if (!confirm('Accept this bid? This will create an order with escrow held.')) return;
    
    try {
      await bidsAPI.acceptBid(bidId);
      alert('Bid accepted! Order created with escrow held.');
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to accept bid');
    }
  };

  const handleRejectBid = async (bidId) => {
    if (!confirm('Reject this bid?')) return;
    
    try {
      await bidsAPI.rejectBid(bidId);
      alert('Bid rejected.');
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to reject bid');
    }
  };

  const handleReleaseEscrow = async (orderId) => {
    if (!confirm('Release escrow payment? This will complete the transaction.')) return;
    
    try {
      await ordersAPI.releaseEscrow(orderId);
      alert('Escrow released! Payment transferred.');
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to release escrow');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Farmer Dashboard - {user.name}
      </h1>
      
      {/* Debug Section */}
      <div className="mb-4">
        <button 
          onClick={() => {
            console.log('🧪 Manual Farmer Data Reload');
            loadData();
          }}
          className="bg-blue-500 text-white px-4 py-2 rounded mr-4"
        >
          🔄 Reload Data (Debug)
        </button>
        <span className="text-sm text-gray-600">
          Products: {products.length} | User ID: {user.id} | Role: {user.role}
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
            <h3 className="text-gray-600 text-sm">Total Revenue</h3>
            <p className="text-3xl font-bold text-green-600">${stats.totalAmount?.toFixed(2) || 0}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Products Listed</h3>
            <p className="text-3xl font-bold text-blue-600">{products.length}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Pending Bids</h3>
            <p className="text-3xl font-bold text-orange-600">
              {bids.filter((b) => b.status === 'pending').length}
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
            My Products
          </button>
          <button
            onClick={() => setActiveTab('bids')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'bids'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            Received Bids
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'orders'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            Orders
          </button>
        </div>
      </div>

      {/* Products Tab */}
      {activeTab === 'products' && (
        <div>
          <button
            onClick={() => setShowAddProduct(true)}
            className="mb-4 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            + Add New Product
          </button>

          <div className="mb-4 text-sm text-gray-600">
            Total products: {products.length}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => (
              <div key={product.id} className="bg-white p-4 rounded-lg shadow">
                <h3 className="font-bold text-lg">{product.name}</h3>
                <p className="text-sm text-gray-600">{product.description}</p>
                <div className="mt-2">
                  <p className="text-primary-600 font-bold">${product.base_price}/{product.unit}</p>
                  <p className="text-sm">Quantity: {product.quantity} {product.unit}</p>
                  <p className="text-sm">Status: <span className="font-semibold">{product.status}</span></p>
                </div>
              </div>
            ))}
          </div>

          {products.length === 0 && (
            <div className="text-center py-12 text-gray-600">
              <div className="text-6xl mb-4">🌾</div>
              <h3 className="text-xl font-semibold mb-2">No products yet</h3>
              <p>Click "Add New Product" to create your first product listing.</p>
            </div>
          )}
        </div>
      )}

      {/* Bids Tab */}
      {activeTab === 'bids' && (
        <div className="space-y-4">
          {bids.filter((bid) => bid.status === 'pending').map((bid) => (
            <div key={bid.id} className="bg-white p-4 rounded-lg shadow">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-lg">{bid.product_name}</h3>
                  <p className="text-sm text-gray-600">Retailer: {bid.retailer_name}</p>
                  <p className="mt-2">Bid: <span className="font-bold text-primary-600">${bid.bid_amount}</span> × {bid.quantity_requested}</p>
                  <p className="text-sm text-gray-600">{bid.message}</p>
                </div>
                <div className="space-x-2">
                  <button
                    onClick={() => handleAcceptBid(bid.id)}
                    className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => handleRejectBid(bid.id)}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white p-4 rounded-lg shadow">
              <h3 className="font-bold text-lg">{order.product_name}</h3>
              <p>Retailer: {order.retailer_name}</p>
              <p>Amount: ${order.amount}</p>
              <p>Escrow: <span className="font-semibold">{order.escrow_status}</span></p>
              <p>Status: <span className="font-semibold">{order.order_status}</span></p>
              {order.escrow_status === 'held' && (
                <button
                  onClick={() => handleReleaseEscrow(order.id)}
                  className="mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Release Escrow
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 max-h-screen overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Add New Product</h2>
            <form onSubmit={handleAddProduct} className="space-y-4">
              <input
                type="text"
                placeholder="Product Name"
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <textarea
                placeholder="Description"
                value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                rows="3"
              />
              <input
                type="text"
                placeholder="Category (e.g., Vegetables)"
                value={productForm.category}
                onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              />
              <div className="flex space-x-2">
                <input
                  type="number"
                  placeholder="Quantity"
                  step="0.1"
                  value={productForm.quantity}
                  onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                  className="flex-1 px-4 py-2 border rounded-lg"
                  required
                />
                <select
                  value={productForm.unit}
                  onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                  className="px-4 py-2 border rounded-lg"
                >
                  <option value="kg">kg</option>
                  <option value="lbs">lbs</option>
                  <option value="units">units</option>
                </select>
              </div>
              <input
                type="number"
                placeholder="Base Price"
                step="0.01"
                value={productForm.base_price}
                onChange={(e) => setProductForm({ ...productForm, base_price: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <div>
                <label className="block text-sm font-medium mb-2">Product Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelectedImage(e.target.files[0])}
                  className="w-full px-4 py-2 border rounded-lg"
                />
              </div>
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Add Product
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default FarmerDashboard;
