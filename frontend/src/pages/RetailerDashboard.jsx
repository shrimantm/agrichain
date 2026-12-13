import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productsAPI, bidsAPI, ordersAPI } from '../services/api';
import ProductCard from '../components/ProductCard';
import DashboardChart from '../components/DashboardChart';
import { FundEscrowModal, DisputeModal, ReviewModal } from '../components/OrderModals';
import { formatCurrency } from '../utils/formatCurrency';

const RetailerDashboard = ({ user }) => {
  const [products, setProducts] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [myOrders, setMyOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeTab, setActiveTab] = useState('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fundOrder, setFundOrder] = useState(null);
  const [disputeOrder, setDisputeOrder] = useState(null);
  const [reviewOrder, setReviewOrder] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [productsRes, bidsRes, ordersRes, statsRes] = await Promise.allSettled([
        productsAPI.getAll(),
        bidsAPI.getMyBids(),
        ordersAPI.getAll(),
        ordersAPI.getStats(),
      ]);

      setProducts(productsRes.status === 'fulfilled' ? productsRes.value.data || [] : []);
      if (bidsRes.status === 'fulfilled') {
        setMyBids(bidsRes.value.data || []);
      } else {
        setMyBids([]);
        setError('Error fetching bids.');
      }
      setMyOrders(ordersRes.status === 'fulfilled' ? ordersRes.value.data || [] : []);
      setStats(statsRes.status === 'fulfilled' ? statsRes.value.data : null);
    } catch (err) {
      console.error('Error loading retailer dashboard data:', err);
      setError('Critical error loading dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBid = async (bidId) => {
    if (!confirm('Cancel this bid?')) return;
    try {
      await bidsAPI.cancelBid(bidId);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to cancel bid');
    }
  };

  const handleFundEscrow = async (orderId) => {
    try {
      await ordersAPI.fundEscrow(orderId);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to fund escrow');
    }
  };

  const handleReleaseEscrow = async (orderId) => {
    if (!confirm('Confirm delivery and release escrow funds to the farmer?')) return;
    try {
      await ordersAPI.releaseEscrow(orderId, { notes: 'Confirmed by buyer' });
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to release escrow');
    }
  };

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Retailer Dashboard - {user.name}
      </h1>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Orders</h3>
            <p className="text-3xl font-bold text-primary-600">{stats.totalOrders}</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-gray-600 text-sm">Total Spending</h3>
            <p className="text-3xl font-bold text-red-600">{formatCurrency(stats.totalAmount || 0)}</p>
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

      <DashboardChart stats={stats} title="Buyer Order & Escrow Analytics" />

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
            My Bids ({myBids.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'orders'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            My Orders ({myOrders.length})
          </button>
        </div>
      </div>

      {/* Products Tab */}
      {activeTab === 'products' && (
        <div>
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              {error}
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
                    Your Bid: <span className="font-bold text-primary-600">{formatCurrency(bid.bid_amount)}</span> × {bid.quantity_requested}
                  </p>
                  <p className="text-sm text-gray-600">
                    Total: {formatCurrency(bid.bid_amount * bid.quantity_requested)}
                  </p>
                  <p className="text-sm mt-2">
                    Status:{' '}
                    <span
                      className={`font-semibold ${
                        bid.status === 'accepted'
                          ? 'text-green-600'
                          : bid.status === 'rejected'
                            ? 'text-red-600'
                            : 'text-orange-600'
                      }`}
                    >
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
          {myOrders.map((order) => (
            <div key={order.id} className="bg-white p-4 rounded-lg shadow">
              <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                <div className="flex-1">
                  <h3 className="font-bold text-lg">Order #{order.id} — {order.product_name}</h3>
                  <p className="text-sm text-gray-600">Farmer: {order.farmer_name} ({order.farmer_phone})</p>
                  <p className="mt-2">
                    Amount: <span className="font-bold text-primary-600">{formatCurrency(order.amount)}</span> | Quantity: {order.quantity}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full font-bold bg-blue-100 text-blue-800">
                      {order.order_status?.replace(/_/g, ' ')}
                    </span>
                    <span className="px-2.5 py-1 rounded-full font-bold bg-orange-100 text-orange-800">
                      ESCROW: {order.escrow_status}
                    </span>
                    {order.dispute_status && order.dispute_status !== 'none' && (
                      <span className="px-2.5 py-1 rounded-full font-bold bg-red-100 text-red-800">
                        DISPUTE: {order.dispute_status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Ordered: {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {order.escrow_status === 'ESCROW_PENDING' && (
                    <button
                      onClick={() => setFundOrder(order)}
                      className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm font-medium"
                    >
                      Pay & Fund Escrow
                    </button>
                  )}

                  {order.escrow_status === 'HELD' && order.order_status === 'DELIVERED' && (
                    <button
                      onClick={() => handleReleaseEscrow(order.id)}
                      className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm font-medium"
                    >
                      Confirm Delivery & Release Payment
                    </button>
                  )}

                  {order.escrow_status === 'HELD' && order.dispute_status !== 'open' && (
                    <button
                      onClick={() => setDisputeOrder(order)}
                      className="px-3 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                    >
                      Raise Dispute
                    </button>
                  )}

                  {order.order_status === 'COMPLETED' && (
                    <button
                      onClick={() => setReviewOrder(order)}
                      className="px-3 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600 text-sm font-medium"
                    >
                      Leave a Review
                    </button>
                  )}

                  <Link
                    to={`/delivery/${order.id}`}
                    className="px-3 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 text-sm font-medium"
                  >
                    Manage / Track Order
                  </Link>
                </div>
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

      {fundOrder && (
        <FundEscrowModal
          order={fundOrder}
          onClose={() => setFundOrder(null)}
          onSuccess={loadData}
        />
      )}

      {disputeOrder && (
        <DisputeModal
          order={disputeOrder}
          onClose={() => setDisputeOrder(null)}
          onSuccess={loadData}
        />
      )}

      {reviewOrder && (
        <ReviewModal
          order={reviewOrder}
          onClose={() => setReviewOrder(null)}
          onSuccess={() => {
            alert('Review submitted!');
            loadData();
          }}
        />
      )}
    </div>
  );
};

export default RetailerDashboard;
