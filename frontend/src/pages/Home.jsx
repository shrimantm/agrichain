import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI, productsAPI } from '../services/api';
import ProductCard from '../components/ProductCard';

const Home = ({ user, onLogin }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const navigate = useNavigate();

  // Login form state
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  
  // Signup form state
  const [signupData, setSignupData] = useState({
    email: '',
    password: '',
    name: '',
    role: 'retailer',
    phone: '',
    address: '',
  });

  useEffect(() => {
    loadProducts();
    if (!user && sessionStorage.getItem('openLoginModal') === 'true') {
      sessionStorage.removeItem('openLoginModal');
      setShowLogin(true);
    }
  }, [user]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await productsAPI.getAll();
      setProducts(data.data || []);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await authAPI.login(loginData);
      onLogin(response.data.user, response.data.token);
      
      // Redirect to dashboard
      if (response.data.user.role === 'farmer') {
        navigate('/farmer/dashboard');
      } else if (response.data.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/retailer/dashboard');
      }
    } catch (error) {
      alert(error.message || 'Login failed');
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    try {
      const response = await authAPI.signup(signupData);
      onLogin(response.data.user, response.data.token);
      
      // Redirect to dashboard
      if (response.data.user.role === 'farmer') {
        navigate('/farmer/dashboard');
      } else if (response.data.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/retailer/dashboard');
      }
    } catch (error) {
      alert(error.message || 'Signup failed');
    }
  };

  if (user) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            Welcome to Agrichain Marketplace
          </h1>
          <p className="text-xl text-gray-600">Browse fresh agricultural products</p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            <p className="mt-4 text-gray-600">Loading products...</p>
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-600">No products available at the moment.</p>
          </div>
        )}
      </div>
    );
  }

  // Not logged in - Show landing page
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-800 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <h1 className="text-5xl font-bold mb-6">
            🌾 Welcome to Agrichain
          </h1>
          <p className="text-2xl mb-8">
            Connecting Farmers and Retailers Through Smart Bidding
          </p>
          <div className="flex justify-center space-x-4">
            <button
              onClick={() => setShowLogin(true)}
              className="px-8 py-3 bg-white text-primary-600 rounded-lg font-semibold hover:bg-gray-100 transition"
            >
              Login
            </button>
            <button
              onClick={() => setShowSignup(true)}
              className="px-8 py-3 bg-primary-500 text-white rounded-lg font-semibold hover:bg-primary-400 transition"
            >
              Sign Up
            </button>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center p-6">
            <div className="text-6xl mb-4">🧑‍🌾</div>
            <h3 className="text-xl font-bold mb-2">For Farmers</h3>
            <p className="text-gray-600">
              List your products, receive bids from retailers, and get the best price for your produce.
            </p>
          </div>
          <div className="text-center p-6">
            <div className="text-6xl mb-4">💰</div>
            <h3 className="text-xl font-bold mb-2">Bidding System</h3>
            <p className="text-gray-600">
              Transparent bidding process with secure escrow payments to protect both parties.
            </p>
          </div>
          <div className="text-center p-6">
            <div className="text-6xl mb-4">🏪</div>
            <h3 className="text-xl font-bold mb-2">For Retailers</h3>
            <p className="text-gray-600">
              Browse fresh produce, place competitive bids, and track deliveries in real-time.
            </p>
          </div>
        </div>
      </div>

      {/* Login Modal */}
      {showLogin && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">Login</h2>
            <form onSubmit={handleLogin} className="space-y-4">
              <input
                type="email"
                placeholder="Email"
                value={loginData.email}
                onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={loginData.password}
                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <button
                type="submit"
                className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setShowLogin(false)}
                className="w-full px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Signup Modal */}
      {showSignup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 max-h-screen overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Sign Up</h2>
            <form onSubmit={handleSignup} className="space-y-4">
              <input
                type="text"
                placeholder="Full Name"
                value={signupData.name}
                onChange={(e) => setSignupData({ ...signupData, name: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={signupData.email}
                onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              />
              <input
                type="password"
                placeholder="Password (min 6 characters)"
                value={signupData.password}
                onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
                minLength="6"
              />
              <select
                value={signupData.role}
                onChange={(e) => setSignupData({ ...signupData, role: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                required
              >
                <option value="retailer">Retailer</option>
                <option value="farmer">Farmer</option>
              </select>
              <input
                type="tel"
                placeholder="Phone (optional)"
                value={signupData.phone}
                onChange={(e) => setSignupData({ ...signupData, phone: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              />
              <textarea
                placeholder="Address (optional)"
                value={signupData.address}
                onChange={(e) => setSignupData({ ...signupData, address: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
                rows="2"
              />
              <button
                type="submit"
                className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => setShowSignup(false)}
                className="w-full px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
