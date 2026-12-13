import { useState, useEffect } from 'react';
import { bidsAPI } from '../services/api';
import { getSocket, joinProductRoom, leaveProductRoom } from '../services/socket';
import { formatCurrency } from '../utils/formatCurrency';

const BidModal = ({ product, onClose, onBidPlaced }) => {
  const [bidAmount, setBidAmount] = useState(product.base_price);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [liveHighestBid, setLiveHighestBid] = useState(product.highest_bid || null);
  const [liveActiveBids, setLiveActiveBids] = useState(product.active_bids || 0);
  const [liveStatus, setLiveStatus] = useState(product.status || 'available');
  const [liveQuantity, setLiveQuantity] = useState(product.quantity);

  useEffect(() => {
    setLiveHighestBid(product.highest_bid || null);
    setLiveActiveBids(product.active_bids || 0);
    setLiveStatus(product.status || 'available');
    setLiveQuantity(product.quantity);
  }, [product]);

  useEffect(() => {
    const socket = getSocket();
    joinProductRoom(product.id);

    const handleBidPlaced = (payload) => {
      if (Number(payload?.productId) !== Number(product.id)) return;
      if (payload.highest_bid !== undefined) setLiveHighestBid(payload.highest_bid);
      if (payload.active_bids !== undefined) setLiveActiveBids(payload.active_bids);
    };

    const handleBidAccepted = (payload) => {
      if (Number(payload?.productId) !== Number(product.id)) return;
      if (payload.productStatus) setLiveStatus(payload.productStatus);
      if (payload.remainingQuantity !== undefined) setLiveQuantity(payload.remainingQuantity);
      if (payload.active_bids !== undefined) setLiveActiveBids(payload.active_bids);
      if (payload.highest_bid !== undefined) setLiveHighestBid(payload.highest_bid);
    };

    socket.on('bid:placed', handleBidPlaced);
    socket.on('bid:accepted', handleBidAccepted);

    return () => {
      socket.off('bid:placed', handleBidPlaced);
      socket.off('bid:accepted', handleBidAccepted);
      leaveProductRoom(product.id);
    };
  }, [product.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (liveStatus !== 'available') {
      setError('This product is no longer available for bidding.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await bidsAPI.placeBid({
        product_id: product.id,
        bid_amount: parseFloat(bidAmount),
        quantity_requested: parseFloat(quantity),
        message,
      });
      alert('Bid placed successfully!');
      onBidPlaced();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to place bid');
    } finally {
      setLoading(false);
    }
  };

  const totalAmount = (bidAmount * quantity).toFixed(2);
  const isClosed = liveStatus !== 'available';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Place Bid</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
        </div>

        <div className="mb-4 p-3 bg-gray-50 rounded-lg space-y-1">
          <h3 className="font-semibold text-gray-800">{product.name}</h3>
          <p className="text-sm text-gray-600">
            Base Price: {formatCurrency(product.base_price)}/{product.unit || 'kg'}
          </p>
          <p className="text-sm text-green-700 font-medium">
            Highest Bid: {liveHighestBid ? `${formatCurrency(liveHighestBid)}/${product.unit || 'kg'}` : 'None yet'} ({liveActiveBids} active)
          </p>
          <p className="text-sm text-gray-600">
            Available: {liveQuantity} {product.unit || 'kg'}
          </p>
        </div>

        {isClosed && (
          <div className="mb-4 p-3 bg-orange-100 text-orange-800 rounded-lg text-sm">
            This listing was just closed and is no longer accepting bids.
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Your Bid Amount (₹ per {product.unit || 'kg'})
            </label>
            <input
              type="number"
              step="0.01"
              min={product.base_price}
              value={bidAmount}
              onChange={(e) => setBidAmount(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Minimum: {formatCurrency(product.base_price)}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Quantity ({product.unit || 'kg'})
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max={liveQuantity}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Max: {liveQuantity} {product.unit || 'kg'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Message (Optional)
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows="3"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="Add a message for the farmer..."
            />
          </div>

          <div className="p-3 bg-primary-50 rounded-lg">
            <p className="text-lg font-bold text-gray-800">
              Total Amount: {formatCurrency(totalAmount)}
            </p>
          </div>

          <div className="flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || isClosed}
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition disabled:bg-gray-400"
            >
              {loading ? 'Placing Bid...' : 'Place Bid'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BidModal;
