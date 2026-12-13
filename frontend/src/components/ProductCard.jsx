import { Link } from 'react-router-dom';
import { productsAPI } from '../services/api';
import { formatCurrency } from '../utils/formatCurrency';

const ProductCard = ({ product }) => {
  const imageUrl = productsAPI.getImage(product.id);

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-shadow duration-300">
      <div className="h-48 bg-gray-200 overflow-hidden">
        {product.image_id ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.src = 'https://via.placeholder.com/400x300?text=No+Image';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400">
            <span className="text-6xl">🌾</span>
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="text-xl font-bold text-gray-800 mb-2">{product.name}</h3>
        
        <p className="text-gray-600 text-sm mb-3 line-clamp-2">
          {product.description || 'Fresh farm produce'}
        </p>

        <div className="flex justify-between items-center mb-3">
          <span className="text-2xl font-bold text-primary-600">
            {formatCurrency(product.base_price)}
            <span className="text-sm text-gray-500">/{product.unit || 'kg'}</span>
          </span>
          <span className="text-gray-600">
            {product.quantity} {product.unit || 'kg'}
          </span>
        </div>

        {product.category && (
          <span className="inline-block px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-xs mb-3">
            {product.category}
          </span>
        )}

        <div className="border-t pt-3">
          <p className="text-sm text-gray-600 mb-2">
            <span className="font-semibold">Farmer:</span> {product.farmer_name || 'Unknown'}
          </p>
          <Link
            to={`/products/${product.id}`}
            className="block w-full text-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
          >
            View Details & Bid
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
