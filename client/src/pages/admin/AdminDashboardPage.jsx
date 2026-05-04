import { useState, useEffect } from 'react';
import { getDashboardStats } from '../../api/adminApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import { FiUsers, FiBook, FiShoppingCart, FiDollarSign } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-6">
    <div className="flex items-center gap-4">
      <div className={`p-3 rounded-lg ${color}`}>
        <Icon className="text-2xl text-white" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  </div>
);

const AdminDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await getDashboardStats();
        setStats(res.data.data.stats);
        setRecentOrders(res.data.data.recentOrders);
      } catch {
        // handle error
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) return <Loader />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={FiUsers} label="Total Users" value={stats?.totalUsers || 0} color="bg-blue-500" />
        <StatCard icon={FiBook} label="Total Books" value={stats?.totalBooks || 0} color="bg-green-500" />
        <StatCard icon={FiShoppingCart} label="Total Orders" value={stats?.totalOrders || 0} color="bg-purple-500" />
        <StatCard icon={FiDollarSign} label="Revenue" value={formatPrice(stats?.totalRevenue || 0)} color="bg-orange-500" />
      </div>

      {/* Recent Orders */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Orders</h2>
        {recentOrders.length === 0 ? (
          <p className="text-gray-500 text-sm">No orders yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2">User</th>
                <th className="pb-2">Book</th>
                <th className="pb-2">Amount</th>
                <th className="pb-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {recentOrders.map((order) => (
                <tr key={order._id}>
                  <td className="py-2">{order.user?.phone || 'N/A'}</td>
                  <td className="py-2">{order.book?.title || 'N/A'}</td>
                  <td className="py-2">{formatPrice(order.amount)}</td>
                  <td className="py-2">{formatDate(order.paidAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
