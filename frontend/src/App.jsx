import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import FarmerDashboard from './pages/FarmerDashboard';
import RetailerDashboard from './pages/RetailerDashboard';
import ProductDetails from './pages/ProductDetails';
import DeliveryPage from './pages/DeliveryPage';

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Load user from localStorage
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (error) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
  }, []);

  const handleLogin = (userData, token) => {
    setUser(userData);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  };

  // Protected route wrapper
  const ProtectedRoute = ({ children, role }) => {
    if (!user) {
      return <Navigate to="/" replace />;
    }
    if (role && user.role !== role) {
      return <Navigate to="/" replace />;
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
            <ProtectedRoute role="farmer">
              <FarmerDashboard user={user} />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/retailer/dashboard"
          element={
            <ProtectedRoute role="retailer">
              <RetailerDashboard user={user} />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/products/:id"
          element={
            <ProtectedRoute>
              <ProductDetails user={user} />
            </ProtectedRoute>
          }
        />
        
        <Route
          path="/delivery/:orderId"
          element={
            <ProtectedRoute>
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
