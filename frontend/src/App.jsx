import { Routes, Route, Navigate } from 'react-router-dom';
import { useState } from 'react';
import { refreshSocketAuth } from './services/socket';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import FarmerDashboard from './pages/FarmerDashboard';
import RetailerDashboard from './pages/RetailerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ProductDetails from './pages/ProductDetails';
import DeliveryPage from './pages/DeliveryPage';

const getDashboardPath = (role) => {
  if (role === 'farmer') return '/farmer/dashboard';
  if (role === 'retailer') return '/retailer/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/';
};

function App() {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    if (!savedUser) return null;
    try {
      return JSON.parse(savedUser);
    } catch {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      return null;
    }
  });

  const handleLogin = (userData, token) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
    refreshSocketAuth();
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    refreshSocketAuth();
  };

  // Protected route wrapper supporting single role or array of allowed roles
  const ProtectedRoute = ({ children, role, roles }) => {
    if (!user) {
      return <Navigate to="/" replace />;
    }
    const allowedRoles = roles || (role ? [role] : null);
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return <Navigate to={getDashboardPath(user.role)} replace />;
    }
    return children;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} onLogout={handleLogout} />
      <Routes>
        <Route path="/" element={<Home user={user} onLogin={handleLogin} />} />

        <Route
          path="/farmer/dashboard"
          element={
            <ProtectedRoute roles={['farmer']}>
              <FarmerDashboard user={user} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/retailer/dashboard"
          element={
            <ProtectedRoute roles={['retailer']}>
              <RetailerDashboard user={user} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminDashboard user={user} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/products/:id"
          element={
            <ProtectedRoute roles={['farmer', 'retailer', 'admin']}>
              <ProductDetails user={user} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/delivery/:orderId"
          element={
            <ProtectedRoute roles={['farmer', 'retailer', 'admin']}>
              <DeliveryPage user={user} />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;
