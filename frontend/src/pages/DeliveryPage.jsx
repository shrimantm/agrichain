import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { ordersAPI, deliveryAPI } from '../services/api';
import { getSocket, joinOrderRoom, leaveOrderRoom } from '../services/socket';
import DeliveryTracker from '../components/DeliveryTracker';
import { FundEscrowModal, DisputeModal, ReviewModal } from '../components/OrderModals';
import { formatCurrency } from '../utils/formatCurrency';

const TRANSIT_STAGES = ['Dispatched', 'In Transit', 'Out for Delivery', 'Delivered'];

const DeliveryPage = ({ user }) => {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFundModal, setShowFundModal] = useState(false);
  const [showDispute, setShowDispute] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [submittingLog, setSubmittingLog] = useState(false);
  const [logForm, setLogForm] = useState({
    status: 'Dispatched',
    location: '',
    vehicle_number: '',
    notes: '',
  });

  useEffect(() => {
    loadDeliveryData();
  }, [orderId]);

  useEffect(() => {
    const socket = getSocket();
    joinOrderRoom(orderId);

    const handleDeliveryUpdated = (payload) => {
      if (Number(payload?.orderId) !== Number(orderId)) return;

      if (payload.orderStatus) {
        setOrder((prev) =>
          prev ? { ...prev, order_status: payload.orderStatus } : prev
        );
      }

      if (payload.log) {
        const entry = {
          status: payload.log.status,
          timestamp: payload.log.timestamp,
          location: payload.log.location,
          notes: payload.log.notes,
          vehicle_number: payload.log.vehicle_number || '',
        };
        setTimeline((prev) => {
          const exists = prev.some(
            (item) =>
              item.status === entry.status &&
              String(item.timestamp) === String(entry.timestamp)
          );
          return exists ? prev : [...prev, entry];
        });
      }
    };

    const handleEscrowUpdated = (payload) => {
      if (Number(payload?.orderId) !== Number(orderId)) return;
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              escrow_status: payload.escrow_status || prev.escrow_status,
              order_status: payload.order_status || prev.order_status,
              dispute_status: payload.dispute_status || prev.dispute_status,
              dispute_reason: payload.dispute_reason || prev.dispute_reason,
            }
          : prev
      );
    };

    socket.on('delivery:updated', handleDeliveryUpdated);
    socket.on('escrow:updated', handleEscrowUpdated);

    return () => {
      socket.off('delivery:updated', handleDeliveryUpdated);
      socket.off('escrow:updated', handleEscrowUpdated);
      leaveOrderRoom(orderId);
    };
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
    setSubmittingLog(true);
    try {
      await deliveryAPI.addLog({
        orderId: parseInt(orderId, 10),
        ...logForm,
      });
      setLogForm({ status: 'In Transit', location: '', vehicle_number: '', notes: '' });
      loadDeliveryData();
    } catch (error) {
      alert(error.message || 'Failed to add delivery update');
    } finally {
      setSubmittingLog(false);
    }
  };

  const handleReleaseEscrow = async () => {
    if (!confirm(`Confirm delivery and release ${formatCurrency(order.amount)} to ${order.farmer_name}?`)) return;
    try {
      await ordersAPI.releaseEscrow(order.id, { notes: 'Delivery confirmed by buyer' });
      loadDeliveryData();
    } catch (error) {
      alert(error.message || 'Failed to release escrow');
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

  const isFarmer = Number(user?.id) === Number(order.farmer_id);
  const isRetailer = Number(user?.id) === Number(order.retailer_id);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Order Hub — #{order.id}
      </h1>

      {/* Order Summary Card */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
          <h2 className="text-xl font-bold text-gray-800">{order.product_name}</h2>
          <div className="flex gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
              {order.order_status?.replace(/_/g, ' ')}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                order.escrow_status === 'RELEASED'
                  ? 'bg-green-100 text-green-800'
                  : order.escrow_status === 'HELD'
                    ? 'bg-orange-100 text-orange-800'
                    : order.escrow_status === 'DISPUTED' || order.escrow_status === 'REFUNDED'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-800'
              }`}
            >
              ESCROW: {order.escrow_status}
            </span>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-500">Tracking ID</p>
            <p className="font-semibold">{order.tracking_id || `ORD-${order.id}`}</p>
          </div>
          <div>
            <p className="text-gray-500">Total Escrow Amount</p>
            <p className="font-bold text-lg text-primary-600">{formatCurrency(order.amount)}</p>
          </div>
          <div>
            <p className="text-gray-500">Quantity</p>
            <p className="font-semibold">{order.quantity} {order.product_unit || 'kg'}</p>
          </div>
          <div>
            <p className="text-gray-500">Delivery Address</p>
            <p className="font-semibold">{order.delivery_address || order.retailer_address}</p>
          </div>
          <div>
            <p className="text-gray-500">Farmer</p>
            <p className="font-semibold">{order.farmer_name} ({order.farmer_phone})</p>
          </div>
          <div>
            <p className="text-gray-500">Retailer (Buyer)</p>
            <p className="font-semibold">{order.retailer_name} ({order.retailer_phone})</p>
          </div>
        </div>

        {order.dispute_status && order.dispute_status !== 'none' && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            <span className="font-bold">Dispute Status:</span> {order.dispute_status.replace(/_/g, ' ').toUpperCase()}
            {order.dispute_reason ? ` — ${order.dispute_reason}` : ''}
          </div>
        )}
      </div>

      {/* 5-Stage Progress Stepper & Timeline */}
      <DeliveryTracker
        orderId={order.id}
        timeline={timeline}
        orderStatus={order.order_status}
        escrowStatus={order.escrow_status}
      />

      {/* Role-Based Action Panel */}
      <div className="mt-6 bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4">Next Actions</h2>

        {/* FARMER VIEW */}
        {isFarmer && (
          <>
            {order.escrow_status === 'ESCROW_PENDING' && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 font-medium">
                ⏳ Waiting for Retailer to fund escrow ({formatCurrency(order.amount)}) before dispatch.
              </div>
            )}

            {order.escrow_status === 'DISPUTED' && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 font-medium">
                ⚠️ This order is disputed. Escrow payout is frozen pending Admin arbitration.
              </div>
            )}

            {order.escrow_status === 'HELD' &&
              !['DELIVERED', 'COMPLETED', 'CANCELLED'].includes(order.order_status) && (
                <form onSubmit={handleAddLog} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Transit Milestone
                      </label>
                      <select
                        value={logForm.status}
                        onChange={(e) => setLogForm({ ...logForm, status: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        {TRANSIT_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Current Location
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., Nashik Mandi Hub, Pune Highway"
                        value={logForm.location}
                        onChange={(e) => setLogForm({ ...logForm, location: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Vehicle / Tracking No. (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., MH-15-AB-4321"
                        value={logForm.vehicle_number}
                        onChange={(e) => setLogForm({ ...logForm, vehicle_number: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Notes (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Dispatch / cold-chain notes..."
                        value={logForm.notes}
                        onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submittingLog}
                    className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-semibold disabled:bg-gray-400"
                  >
                    {submittingLog ? 'Updating...' : 'Add Transit Update'}
                  </button>
                </form>
              )}

            {order.order_status === 'DELIVERED' && order.escrow_status === 'HELD' && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-blue-800">
                📬 Marked Delivered — awaiting Retailer confirmation to release {formatCurrency(order.amount)}.
              </div>
            )}

            {order.order_status === 'COMPLETED' && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-green-800 font-medium">
                ✅ Order completed and {formatCurrency(order.amount)} released from escrow!
              </div>
            )}
          </>
        )}

        {/* RETAILER VIEW */}
        {isRetailer && (
          <div className="space-y-4">
            {order.escrow_status === 'ESCROW_PENDING' && (
              <button
                onClick={() => setShowFundModal(true)}
                className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
              >
                Pay & Fund Escrow ({formatCurrency(order.amount)})
              </button>
            )}

            {order.escrow_status === 'HELD' &&
              !['DELIVERED', 'COMPLETED'].includes(order.order_status) && (
                <div className="flex flex-col sm:flex-row gap-3 items-center justify-between p-4 bg-blue-50 rounded-lg">
                  <span className="text-sm text-blue-800 font-medium">
                    🛡️ Escrow ({formatCurrency(order.amount)}) is safely held. Tracking farmer dispatch updates live.
                  </span>
                  <button
                    onClick={() => setShowDispute(true)}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-semibold"
                  >
                    Raise Dispute
                  </button>
                </div>
              )}

            {order.order_status === 'DELIVERED' && order.escrow_status === 'HELD' && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handleReleaseEscrow}
                  className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold"
                >
                  Confirm Delivery & Release {formatCurrency(order.amount)} to Farmer
                </button>
                <button
                  onClick={() => setShowDispute(true)}
                  className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold"
                >
                  Raise Dispute
                </button>
              </div>
            )}

            {order.escrow_status === 'DISPUTED' && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 font-medium">
                ⚠️ Dispute open — escrow payout is frozen pending Admin review.
              </div>
            )}

            {order.order_status === 'COMPLETED' && (
              <button
                onClick={() => setShowReview(true)}
                className="w-full px-6 py-3 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 font-semibold"
              >
                Leave a Review for {order.farmer_name}
              </button>
            )}
          </div>
        )}
      </div>

      {showFundModal && (
        <FundEscrowModal
          order={order}
          onClose={() => setShowFundModal(false)}
          onSuccess={loadDeliveryData}
        />
      )}

      {showDispute && (
        <DisputeModal
          order={order}
          onClose={() => setShowDispute(false)}
          onSuccess={loadDeliveryData}
        />
      )}

      {showReview && (
        <ReviewModal
          order={order}
          onClose={() => setShowReview(false)}
          onSuccess={() => {
            alert('Review submitted!');
            loadDeliveryData();
          }}
        />
      )}
    </div>
  );
};

export default DeliveryPage;
