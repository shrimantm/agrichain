import { Link } from 'react-router-dom';
import NotificationBell from './NotificationBell';

const Navbar = ({ user, onLogout }) => {
  return (
    <nav className="bg-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center">
              <span className="text-2xl font-bold text-primary-600">🌾 Agrichain</span>
            </Link>
          </div>

          <div className="flex items-center space-x-4">
            {user ? (
              <>
                <span className="text-gray-700">
                  Welcome, <span className="font-semibold">{user.name}</span>
                </span>
                <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm">
                  {user.role === 'farmer' ? '🧑‍🌾 Farmer' : user.role === 'admin' ? '🛡️ Admin' : '🏪 Retailer'}
                </span>
                <Link
                  to={
                    user.role === 'farmer'
                      ? '/farmer/dashboard'
                      : user.role === 'admin'
                        ? '/admin/dashboard'
                        : '/retailer/dashboard'
                  }
                  className="text-primary-600 hover:text-primary-700 font-medium"
                >
                  Dashboard
                </Link>
                <NotificationBell user={user} />
                <button
                  onClick={onLogout}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="text-gray-600">
                <span className="font-medium">Please login to continue</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
