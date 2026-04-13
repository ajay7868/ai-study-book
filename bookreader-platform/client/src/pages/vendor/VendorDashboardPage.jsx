import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getVendorDashboard } from '../../api/vendorApi';
import { getUniversityAnalytics } from '../../api/universityApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import { FiBook, FiShoppingCart, FiDollarSign, FiClock, FiUsers, FiUserCheck } from 'react-icons/fi';

const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5">
    <div className="flex items-center gap-3">
      <div className={`p-3 rounded-lg ${color}`}><Icon className="text-xl text-white" /></div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  </div>
);

const VendorDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [uniStats, setUniStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const vendor = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('vendor') || '{}'); } catch { return {}; }
  }, []);
  const isUniversity = vendor.businessType === 'institution';

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await getVendorDashboard();
        setStats(res.data.data.stats);
        setOrders(res.data.data.recentOrders);
        if (isUniversity) {
          const uniRes = await getUniversityAnalytics();
          setUniStats(uniRes.data.data.stats);
        }
      } catch (err) {
        console.error('Dashboard load failed:', err);
      }
      finally { setLoading(false); }
    };
    fetch();
  }, [isUniversity]);

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{isUniversity ? 'University Dashboard' : 'Vendor Dashboard'}</h1>
        <Link to="/vendor/books/upload" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          Upload Book
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={FiBook} label="Total Books" value={stats?.totalBooks || 0} color="bg-blue-500" />
        <StatCard icon={FiShoppingCart} label="Total Sales" value={stats?.totalSales || 0} color="bg-green-500" />
        <StatCard icon={FiDollarSign} label="Total Earnings" value={formatPrice(stats?.totalEarnings || 0)} color="bg-purple-500" />
        <StatCard icon={FiClock} label="Pending Payout" value={formatPrice(stats?.pendingPayout || 0)} color="bg-orange-500" />
      </div>

      {isUniversity && uniStats && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <StatCard icon={FiUserCheck} label="Teachers" value={uniStats.totalTeachers} color="bg-emerald-500" />
          <StatCard icon={FiUsers} label="Enrolled Students" value={uniStats.enrolledStudents} color="bg-cyan-500" />
          <StatCard icon={FiBook} label="Active Books" value={uniStats.activeBooks} color="bg-indigo-500" />
        </div>
      )}

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-8">
        <p className="text-sm text-gray-600">Platform commission: <span className="font-semibold">{stats?.commissionRate || 30}%</span> — You keep <span className="font-semibold text-green-600">{100 - (stats?.commissionRate || 30)}%</span> of every sale</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Sales</h2>
        {orders.length === 0 ? (
          <p className="text-gray-500 text-sm">No sales yet. Upload your first book to get started!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[500px]">
              <thead><tr className="text-left text-gray-500 border-b"><th className="pb-2">Book</th><th className="pb-2">Buyer</th><th className="pb-2">Amount</th><th className="pb-2">Date</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td className="py-2">{o.book?.title || 'N/A'}</td>
                    <td className="py-2">{o.user?.phone || 'N/A'}</td>
                    <td className="py-2">{formatPrice(o.vendorEarning || o.amount)}</td>
                    <td className="py-2 text-gray-500">{formatDate(o.paidAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default VendorDashboardPage;
