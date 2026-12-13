import { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import { formatCurrency } from '../utils/formatCurrency';

const AdminDashboard = ({ user }) => {
  const [activeTab, setActiveTab] = useState('disputes');
  const [disputes, setDisputes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAdminData();
  }, []);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [disputesRes, ordersRes, usersRes] = await Promise.all([
        adminAPI.getDisputes(),
        adminAPI.getOrders(),
        adminAPI.getUsers(),
      ]);
      setDisputes(disputesRes.data || []);
      setOrders(ordersRes.data || []);
      setUsers(usersRes.data || []);
    } catch (error) {
      console.error('Error loading admin data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveDispute = async (orderId, decision) => {
    if (!confirm(`Confirm ${decision} of escrow for Order #${orderId}?`)) return;
    try {
      await adminAPI.resolveDispute(orderId, decision, `Resolved by admin (${user.name})`);
      alert(`Escrow ${decision} completed.`);
      loadAdminData();
    } catch (error) {
      alert(error.message || 'Failed to resolve dispute');
    }
  };

  const handleToggleVerify = async (targetUser) => {
    try {
      await adminAPI.verifyUser(targetUser.id, !targetUser.is_verified);
      loadAdminData();
    } catch (error) {
      alert(error.message || 'Failed to update verification');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">
        Admin Dashboard - {user.name}
      </h1>

      <div className="mb-6 border-b flex space-x-4">
        {['disputes', 'orders', 'users'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium capitalize ${
              activeTab === tab
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-600'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-600">Loading platform data...</div>
      ) : (
        <>
          {activeTab === 'disputes' && (
            <div className="space-y-4">
              {disputes.length === 0 ? (
                <p className="text-gray-600">No disputes recorded.</p>
              ) : (
                disputes.map((order) => (
                  <div key={order.id} className="bg-white p-4 rounded-lg shadow flex justify-between items-start">
                    <div>
                      <h3 className="font-bold">Order #{order.id} — {order.product_name}</h3>
                      <p className="text-sm text-gray-600">Farmer: {order.farmer_name} | Buyer: {order.retailer_name}</p>
                      <p className="text-sm mt-1">Amount: <span className="font-semibold">{formatCurrency(order.amount)}</span> | Escrow: {order.escrow_status}</p>
                      <p className="text-sm text-red-700 mt-1">Reason: {order.dispute_reason}</p>
                      <p className="text-xs text-gray-500 mt-1">Dispute Status: {order.dispute_status}</p>
                    </div>
                    {order.dispute_status === 'open' && ['HELD', 'DISPUTED'].includes(order.escrow_status) && (
                      <div className="space-x-2">
                        <button
                          onClick={() => handleResolveDispute(order.id, 'release')}
                          className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
                        >
                          Force Release
                        </button>
                        <button
                          onClick={() => handleResolveDispute(order.id, 'refund')}
                          className="px-3 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
                        >
                          Refund Buyer
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order.id} className="bg-white p-4 rounded-lg shadow">
                  <h3 className="font-bold">Order #{order.id} — {order.product_name}</h3>
                  <p className="text-sm text-gray-600">Farmer: {order.farmer_name} | Retailer: {order.retailer_name}</p>
                  <p className="text-sm mt-1">
                    Amount: {formatCurrency(order.amount)} | Status: {order.order_status} | Escrow: {order.escrow_status}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-3">
              {users.map((u) => (
                <div key={u.id} className="bg-white p-4 rounded-lg shadow flex justify-between items-center">
                  <div>
                    <p className="font-bold">{u.name} <span className="text-xs uppercase text-gray-500">({u.role})</span></p>
                    <p className="text-sm text-gray-600">{u.email}</p>
                  </div>
                  <button
                    onClick={() => handleToggleVerify(u)}
                    className={`px-3 py-1 rounded text-sm text-white ${
                      u.is_verified ? 'bg-gray-500 hover:bg-gray-600' : 'bg-primary-600 hover:bg-primary-700'
                    }`}
                  >
                    {u.is_verified ? 'Verified (Revoke)' : 'Verify Account'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
