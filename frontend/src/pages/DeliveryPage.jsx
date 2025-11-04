import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ordersAPI, deliveryAPI } from '../services/api';
import DeliveryTracker from '../components/DeliveryTracker';

const DeliveryPage = ({ user }) => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddLog, setShowAddLog] = useState(false);
  const [logForm, setLogForm] = useState({
    status: '',
    location: '',
    notes: '',
  });

  useEffect(() => {
    loadDeliveryData();
  }, [orderId]);

  const loadDeliveryData = async () => {
    try {
      const [orderData, timelineData] = await Promise.all([
        ordersAPI.getById(orderId),
        deliveryAPI.getTimeline(orderId),
      ]);
      setOrder(orderData.data);
      setTimeline(timelineData.timeline || []);
    } catch (error) {
      console.error('Error loading delivery data:', error);
      alert('Order not found');
    } finally {
      setLoading(false);
    }
  };

  const handleAddLog = async (e) => {
    e.preventDefault();
    try {
      await deliveryAPI.addLog({
        orderId: parseInt(orderId),
        ...logForm,
      });
      alert('Delivery log added successfully');
      setShowAddLog(false);
      setLogForm({ status: '', location: '', notes: '' });
      loadDeliveryData();
    } catch (error) {
      alert(error.message || 'Failed to add delivery log');
    }
  };

  const handleMarkComplete = async () => {
    if (!confirm('Mark delivery as complete?')) return;
    
    try {
      await deliveryAPI.markComplete(orderId, {
        location: 'Destination',
        notes: 'Delivery completed successfully',
      });
      alert('Delivery marked as complete!');
      loadDeliveryData();
    } catch (error) {
      alert(error.message || 'Failed to mark delivery complete');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <p className="text-center text-gray-600">Order not found</p>
      </div>
    );
  }

  const isFarmer = user?.id === order.farmer_id;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Order Delivery Tracking
      </h1>

      {/* Order Details Card */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Order Details</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-gray-600">Order ID</p>
            <p className="font-semibold">#{order.id}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Product</p>
            <p className="font-semibold">{order.product_name}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Quantity</p>
            <p className="font-semibold">{order.quantity}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Amount</p>
            <p className="font-semibold text-primary-600">${order.amount}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Farmer</p>
            <p className="font-semibold">{order.farmer_name}</p>
            <p className="text-sm text-gray-600">{order.farmer_phone}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Retailer</p>
            <p className="font-semibold">{order.retailer_name}</p>
            <p className="text-sm text-gray-600">{order.retailer_phone}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Delivery Address</p>
            <p className="font-semibold">{order.delivery_address || order.retailer_address}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Escrow Status</p>
            <p className={`font-semibold ${
              order.escrow_status === 'released' ? 'text-green-600' :
              order.escrow_status === 'held' ? 'text-orange-600' :
              'text-gray-600'
            }`}>
              {order.escrow_status.toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Delivery Tracker */}
      <DeliveryTracker timeline={timeline} orderStatus={order.order_status} />

      {/* Farmer Actions */}
      {isFarmer && (
        <div className="mt-6 space-y-4">
          <button
            onClick={() => setShowAddLog(true)}
            className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-semibold"
          >
            Add Delivery Update
          </button>
          
          {order.order_status !== 'delivered' && (
            <button
              onClick={handleMarkComplete}
              className="w-full px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
            >
              Mark Delivery Complete
            </button>
          )}
        </div>
      )}

      {/* Add Log Modal */}
      {showAddLog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">Add Delivery Update</h2>
            <form onSubmit={handleAddLog} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <input
                  type="text"
                  placeholder="e.g., Picked up, In transit, Out for delivery"
                  value={logForm.status}
                  onChange={(e) => setLogForm({ ...logForm, status: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  placeholder="Current location"
                  value={logForm.location}
                  onChange={(e) => setLogForm({ ...logForm, location: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  placeholder="Additional information..."
                  value={logForm.notes}
                  onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg"
                  rows="3"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddLog(false)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Add Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryPage;
