import { useState } from 'react';
import { ordersAPI, deliveryAPI } from '../services/api';
import { formatCurrency } from '../utils/formatCurrency';

export const FundEscrowModal = ({ order, onClose, onSuccess }) => {
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await ordersAPI.fundEscrow(order.id, {
        payment_method: paymentMethod,
        notes: notes || `Escrow funded via ${paymentMethod}`,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to fund escrow');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          Fund Escrow — Order #{order.id}
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          {order.product_name} ({order.quantity} units) • Farmer: {order.farmer_name}
        </p>

        <div className="p-4 bg-primary-50 rounded-lg mb-4 flex justify-between items-center">
          <span className="text-sm font-medium text-gray-700">Escrow Deposit Amount</span>
          <span className="text-2xl font-bold text-primary-700">
            {formatCurrency(order.amount)}
          </span>
        </div>

        {error && (
          <div className="mb-3 p-3 bg-red-100 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Payment Method (Simulated Escrow Checkout)
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg"
            >
              <option value="UPI">UPI (GPay / PhonePe / BHIM)</option>
              <option value="NetBanking">NetBanking (NEFT / IMPS)</option>
              <option value="AgriChain Escrow Wallet">AgriChain Escrow Wallet</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Reference Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., UTR / reference note"
              className="w-full px-3 py-2 border rounded-lg"
            />
          </div>
          <p className="text-xs text-gray-500">
            Funds remain safely locked in AgriChain Escrow until you confirm delivery.
          </p>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-semibold"
            >
              {submitting ? 'Processing...' : `Pay & Fund ${formatCurrency(order.amount)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const DisputeModal = ({ order, onClose, onSuccess }) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await ordersAPI.fileDispute(order.id, reason);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to file dispute');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          Raise Dispute — Order #{order.id}
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          {order.product_name} ({formatCurrency(order.amount)} in escrow)
        </p>
        {error && (
          <div className="mb-3 p-3 bg-red-100 text-red-700 rounded text-sm">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Dispute Reason
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows="4"
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Describe the issue (e.g., damaged produce, missing quantity, delayed shipment)..."
              required
            />
          </div>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-400"
            >
              {submitting ? 'Submitting...' : 'Submit Dispute'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const ReviewModal = ({ order, onClose, onSuccess }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await deliveryAPI.addReview({
        orderId: order.id,
        rating,
        comment,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          Rate Farmer — {order.farmer_name}
        </h2>
        <p className="text-sm text-gray-600 mb-4">
          Order #{order.id}: {order.product_name}
        </p>
        {error && (
          <div className="mb-3 p-3 bg-red-100 text-red-700 rounded text-sm">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Star Rating
            </label>
            <div className="flex space-x-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`text-3xl leading-none ${
                    star <= rating ? 'text-yellow-400' : 'text-gray-300'
                  }`}
                  aria-label={`Rate ${star} stars`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Feedback (Optional)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows="3"
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="Share your experience with produce quality and delivery..."
            />
          </div>
          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-gray-400"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
