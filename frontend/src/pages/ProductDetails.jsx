import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { productsAPI, bidsAPI } from '../services/api';
import BidModal from '../components/BidModal';

const ProductDetails = ({ user }) => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBidModal, setShowBidModal] = useState(false);

  useEffect(() => {
    loadProductDetails();
  }, [id]);

  const loadProductDetails = async () => {
    try {
      const [productData, bidsData] = await Promise.all([
        productsAPI.getById(id),
        bidsAPI.getByProduct(id),
      ]);
      setProduct(productData.data);
      setBids(bidsData.data || []);
    } catch (error) {
      console.error('Error loading product:', error);
      alert('Product not found');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <p className="text-center text-gray-600">Product not found</p>
      </div>
    );
  }

  const imageUrl = productsAPI.getImage(product.id);
  const isRetailer = user?.role === 'retailer';
  const isFarmer = user?.role === 'farmer';
  const isOwnProduct = user?.id === product.farmer_id;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="grid md:grid-cols-2 gap-8 p-8">
          {/* Image Section */}
          <div>
            {product.image_id ? (
              <img
                src={imageUrl}
                alt={product.name}
                className="w-full h-96 object-cover rounded-lg"
                onError={(e) => {
                  e.target.src = 'https://via.placeholder.com/400x400?text=No+Image';
                }}
              />
            ) : (
              <div className="w-full h-96 bg-gray-200 rounded-lg flex items-center justify-center">
                <span className="text-9xl">🌾</span>
              </div>
            )}
          </div>

          {/* Details Section */}
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-4">{product.name}</h1>
            
            {product.category && (
              <span className="inline-block px-4 py-1 bg-primary-100 text-primary-700 rounded-full text-sm mb-4">
                {product.category}
              </span>
            )}

            <p className="text-gray-600 mb-6">{product.description}</p>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span className="text-gray-600">Base Price:</span>
                <span className="text-3xl font-bold text-primary-600">
                  ${product.base_price} <span className="text-lg">/ {product.unit}</span>
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Available Quantity:</span>
                <span className="font-semibold text-lg">
                  {product.quantity} {product.unit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Status:</span>
                <span className={`font-semibold ${
                  product.status === 'available' ? 'text-green-600' : 'text-red-600'
                }`}>
                  {product.status.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="border-t pt-4 mb-6">
              <h3 className="font-semibold text-gray-800 mb-2">Farmer Information</h3>
              <p className="text-gray-600">Name: {product.farmer_name}</p>
              <p className="text-gray-600">Phone: {product.farmer_phone}</p>
              <p className="text-gray-600 text-sm">{product.farmer_address}</p>
            </div>

            {/* Actions */}
            {isRetailer && product.status === 'available' && (
              <button
                onClick={() => setShowBidModal(true)}
                className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-semibold text-lg"
              >
                Place Bid
              </button>
            )}

            {isFarmer && isOwnProduct && (
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-blue-800">This is your product</p>
                <p className="text-sm text-blue-600">Manage it from your dashboard</p>
              </div>
            )}

            {product.status !== 'available' && (
              <div className="bg-gray-100 p-4 rounded-lg text-center">
                <p className="text-gray-600 font-semibold">This product is no longer available</p>
              </div>
            )}
          </div>
        </div>

        {/* Bids Section - Only visible to farmer */}
        {isFarmer && isOwnProduct && bids.length > 0 && (
          <div className="border-t p-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">
              Received Bids ({bids.length})
            </h2>
            <div className="space-y-3">
              {bids.map((bid) => (
                <div key={bid.id} className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{bid.retailer_name}</p>
                      <p className="text-sm text-gray-600">{bid.retailer_email}</p>
                      <p className="mt-2">
                        Bid: <span className="font-bold text-primary-600">${bid.bid_amount}</span> × {bid.quantity_requested} = ${(bid.bid_amount * bid.quantity_requested).toFixed(2)}
                      </p>
                      {bid.message && <p className="text-sm text-gray-600 italic mt-1">"{bid.message}"</p>}
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      bid.status === 'accepted' ? 'bg-green-100 text-green-700' :
                      bid.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-orange-100 text-orange-700'
                    }`}>
                      {bid.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bid Modal */}
      {showBidModal && (
        <BidModal
          product={product}
          onClose={() => setShowBidModal(false)}
          onBidPlaced={loadProductDetails}
        />
      )}
    </div>
  );
};

export default ProductDetails;
