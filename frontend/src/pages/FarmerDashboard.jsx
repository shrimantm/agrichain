import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { productsAPI, bidsAPI, ordersAPI } from '../services/api';
import DashboardChart from '../components/DashboardChart';
import { formatCurrency } from '../utils/formatCurrency';

const emptyProductForm = {
  name: '',
  description: '',
  category: '',
  quantity: '',
  unit: 'kg',
  base_price: '',
};

const FarmerDashboard = ({ user }) => {
  const [products, setProducts] = useState([]);
  const [bids, setBids] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('products');
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [editForm, setEditForm] = useState({ ...emptyProductForm, status: 'available' });
  const [selectedImage, setSelectedImage] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [productsRes, bidsRes, ordersRes, statsRes] = await Promise.allSettled([
        productsAPI.getFarmerProducts(),
        bidsAPI.getReceivedBids(),
        ordersAPI.getAll(),
        ordersAPI.getStats(),
      ]);

      setProducts(productsRes.status === 'fulfilled' ? productsRes.value.data || [] : []);
      setBids(bidsRes.status === 'fulfilled' ? bidsRes.value.data || [] : []);
      setOrders(ordersRes.status === 'fulfilled' ? ordersRes.value.data || [] : []);
      setStats(statsRes.status === 'fulfilled' ? statsRes.value.data : null);
    } catch (error) {
      console.error('Error loading farmer dashboard data:', error);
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
      setShowAddProduct(false);
      setProductForm(emptyProductForm);
      setSelectedImage(null);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to add product');
    }
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setEditForm({
      name: product.name || '',
      description: product.description || '',
      category: product.category || '',
      quantity: product.quantity || '',
      unit: product.unit || 'kg',
      base_price: product.base_price || '',
      status: product.status === 'removed' ? 'removed' : 'available',
    });
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    try {
      await productsAPI.update(editingProduct.id, {
        ...editForm,
        quantity: parseFloat(editForm.quantity),
        base_price: parseFloat(editForm.base_price),
      });
      setEditingProduct(null);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to update product');
    }
  };

  const handleDeleteProduct = async () => {
    if (!deletingProduct) return;
    try {
      await productsAPI.delete(deletingProduct.id);
      setDeletingProduct(null);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to delete product');
    }
  };

  const handleAcceptBid = async (bidId) => {
    if (!confirm('Accept this bid? This will create an order awaiting buyer escrow payment.')) return;
    try {
      const res = await bidsAPI.acceptBid(bidId);
      if (res?.data?.order_id) {
        navigate(`/delivery/${res.data.order_id}`);
      } else {
        loadData();
      }
    } catch (error) {
      alert(error.message || 'Failed to accept bid');
    }
  };

  const handleRejectBid = async (bidId) => {
    if (!confirm('Reject this bid?')) return;
    try {
      await bidsAPI.rejectBid(bidId);
      loadData();
    } catch (error) {
      alert(error.message || 'Failed to reject bid');
    }
  };

  const pendingBids = bids.filter((b) => b.status === 'pending');

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Farmer Dashboard - {user.name}
      </h1>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Orders</h3>
            <p className="text-3xl font-bold text-primary-600">{stats.totalOrders}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Revenue</h3>
            <p className="text-3xl font-bold text-green-600">{formatCurrency(stats.totalAmount || 0)}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Products Listed</h3>
            <p className="text-3xl font-bold text-blue-600">{products.length}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Pending Bids</h3>
            <p className="text-3xl font-bold text-orange-600">{pendingBids.length}</p>
          </div>
        </div>
      )}

      <DashboardChart stats={stats} title="Farmer Sales & Escrow Analytics" />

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
            My Products ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('bids')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'bids'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            Received Bids ({pendingBids.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'orders'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            Orders ({orders.length})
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((product) => (
              <div key={product.id} className="bg-white p-4 rounded-lg shadow flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-lg">{product.name}</h3>
                  <p className="text-sm text-gray-600">{product.description}</p>
                  <div className="mt-2 space-y-1">
                    <p className="text-primary-600 font-bold">{formatCurrency(product.base_price)}/{product.unit}</p>
                    <p className="text-sm">Quantity: {product.quantity} {product.unit}</p>
                    <p className="text-sm">Status: <span className="font-semibold uppercase">{product.status}</span></p>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t flex space-x-2">
                  <button
                    onClick={() => openEditModal(product)}
                    className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setDeletingProduct(product)}
                    className="flex-1 px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                  >
                    Delete
                  </button>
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
          {pendingBids.length === 0 ? (
            <div className="text-center py-12 text-gray-600">No pending bids right now.</div>
          ) : (
            pendingBids.map((bid) => (
              <div key={bid.id} className="bg-white p-4 rounded-lg shadow">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg">{bid.product_name}</h3>
                    <p className="text-sm text-gray-600">Retailer: {bid.retailer_name}</p>
                    <p className="mt-2">
                      Bid: <span className="font-bold text-primary-600">{formatCurrency(bid.bid_amount)}</span> × {bid.quantity_requested} = {formatCurrency(bid.bid_amount * bid.quantity_requested)}
                    </p>
                    {bid.message && <p className="text-sm text-gray-600">{bid.message}</p>}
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
            ))
          )}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="text-center py-12 text-gray-600">No orders yet.</div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="bg-white p-4 rounded-lg shadow flex flex-col sm:flex-row justify-between items-start gap-4">
                <div>
                  <h3 className="font-bold text-lg">Order #{order.id} — {order.product_name}</h3>
                  <p className="text-sm text-gray-600">Retailer: {order.retailer_name} | Quantity: {order.quantity} {order.product_unit || 'kg'}</p>
                  <p className="mt-1">Total Amount: <span className="font-semibold text-primary-600">{formatCurrency(order.amount)}</span></p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full font-bold bg-blue-100 text-blue-800">
                      {order.order_status?.replace(/_/g, ' ')}
                    </span>
                    <span className="px-2.5 py-1 rounded-full font-bold bg-orange-100 text-orange-800">
                      ESCROW: {order.escrow_status}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/delivery/${order.id}`}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                >
                  Manage / Track Order
                </Link>
              </div>
            ))
          )}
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
                  <option value="quintal">quintal</option>
                  <option value="lbs">lbs</option>
                  <option value="units">units</option>
                </select>
              </div>
              <input
                type="number"
                placeholder="Starting Price (₹ / unit)"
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

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 max-h-screen overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Edit Product</h2>
            <form onSubmit={handleUpdateProduct} className="space-y-4">
              <input
                type="text"
                placeholder="Product Name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <textarea
                placeholder="Description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                rows="3"
              />
              <input
                type="text"
                placeholder="Category"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              />
              <div className="flex space-x-2">
                <input
                  type="number"
                  placeholder="Quantity"
                  step="0.1"
                  value={editForm.quantity}
                  onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })}
                  className="flex-1 px-4 py-2 border rounded-lg"
                  required
                />
                <select
                  value={editForm.unit}
                  onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                  className="px-4 py-2 border rounded-lg"
                >
                  <option value="kg">kg</option>
                  <option value="quintal">quintal</option>
                  <option value="lbs">lbs</option>
                  <option value="units">units</option>
                </select>
              </div>
              <input
                type="number"
                placeholder="Starting Price (₹ / unit)"
                step="0.01"
                value={editForm.base_price}
                onChange={(e) => setEditForm({ ...editForm, base_price: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              >
                <option value="available">Available</option>
                <option value="removed">Removed</option>
              </select>
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-sm w-full p-6">
            <h2 className="text-xl font-bold text-gray-800 mb-2">Delete Product</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete <span className="font-semibold">{deletingProduct.name}</span>? This will also remove any pending bids.
            </p>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FarmerDashboard;
