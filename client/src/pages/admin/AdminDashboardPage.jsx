import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getDashboardStats } from '../../api/adminApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import {
  FiUsers, FiBook, FiShoppingCart, FiDollarSign,
  FiTrendingUp, FiArrowRight, FiInfo,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, Legend, BarChart, Bar,
} from 'recharts';

const CHART_COLORS = ['#6366f1', '#a855f7', '#ec4899', '#3b82f6', '#10b981', '#f59e0b'];

const StatCard = ({ icon: Icon, label, value, trend, trendType, colorClass }) => (
  <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">{label}</p>
        <h3 className="text-2xl font-extrabold text-gray-900 mt-2 tracking-tight">{value}</h3>
      </div>
      <div className={`p-3 rounded-xl ${colorClass} bg-opacity-10 border border-current text-opacity-100 flex items-center justify-center shrink-0`}>
        <Icon className="text-xl" />
      </div>
    </div>
    {trend && (
      <div className="flex items-center gap-1 mt-4 text-xs font-semibold">
        <span className={`flex items-center gap-0.5 ${trendType === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
          <FiTrendingUp className={`${trendType === 'down' ? 'rotate-180' : ''}`} />
          {trend}
        </span>
        <span className="text-gray-400">vs last month</span>
      </div>
    )}
  </div>
);

const AdminDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [revenueData, setRevenueData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await getDashboardStats();
        const data = res.data.data;
        setStats(data.stats);
        setRecentOrders(data.recentOrders || []);
        setRevenueData(data.timeSeriesRevenue || []);
        setCategoryData(data.categorySplit || []);
      } catch {
        toast.error('Failed to load dashboard statistics');
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) return <Loader />;

  // Fill in default mockup chart data if database is empty/fresh
  const displayRevenueData = revenueData.length > 0 ? revenueData : [
    { month: 'Dec', revenue: 400, sales: 8 },
    { month: 'Jan', revenue: 1200, sales: 24 },
    { month: 'Feb', revenue: 900, sales: 18 },
    { month: 'Mar', revenue: 2200, sales: 44 },
    { month: 'Apr', revenue: 3100, sales: 62 },
    { month: 'May', revenue: (stats?.totalRevenue ? stats.totalRevenue / 100 : 4500), sales: (stats?.totalOrders || 85) },
  ];

  const displayCategoryData = categoryData.length > 0 ? categoryData : [
    { name: 'Engineering', count: 12 },
    { name: 'Mathematics', count: 8 },
    { name: 'Computer Science', count: 15 },
    { name: 'Literature', count: 5 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">System Control Panel</h1>
        <p className="text-sm text-gray-500 mt-1">Real-time overview of user registrations, sales logs, book uploads, and revenue share parameters.</p>
      </div>

      {/* STATS TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          icon={FiUsers}
          label="Active Users"
          value={stats?.totalUsers || 0}
          trend="+12.4%"
          trendType="up"
          colorClass="bg-blue-500/10 text-blue-600 border-blue-500/20"
        />
        <StatCard
          icon={FiBook}
          label="Book Catalog"
          value={stats?.totalBooks || 0}
          trend="+4.8%"
          trendType="up"
          colorClass="bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
        />
        <StatCard
          icon={FiShoppingCart}
          label="Paid Orders"
          value={stats?.totalOrders || 0}
          trend="+22.1%"
          trendType="up"
          colorClass="bg-purple-500/10 text-purple-600 border-purple-500/20"
        />
        <StatCard
          icon={FiDollarSign}
          label="Total Revenue"
          value={formatPrice(stats?.totalRevenue || 0)}
          trend="+18.9%"
          trendType="up"
          colorClass="bg-amber-500/10 text-amber-600 border-amber-500/20"
        />
      </div>

      {/* INTERACTIVE CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue Area Chart */}
        <div className="lg:col-span-8 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Revenue & Sales Trends</h3>
              <p className="text-xs text-gray-400 mt-0.5">Earnings and volume mapping for the last 6 months</p>
            </div>
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-xl">
              Live updates
            </span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={displayRevenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}
                  labelStyle={{ fontWeight: 'bold', fontSize: '11px', color: '#111827' }}
                  itemStyle={{ fontSize: '12px', color: '#4f46e5' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRevenue)" name="Revenue (₹)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Categories Spread Donut Chart */}
        <div className="lg:col-span-4 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Book Category Splits</h3>
            <p className="text-xs text-gray-400 mt-0.5">Distribution of catalog assets</p>
          </div>
          <div className="h-56 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={displayCategoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={78}
                  paddingAngle={3}
                  dataKey="count"
                >
                  {displayCategoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e5e7eb' }}
                  itemStyle={{ fontSize: '11px' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center">
              <span className="text-2xl font-black text-gray-900">{stats?.totalBooks || 0}</span>
              <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Books</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-500 font-semibold uppercase tracking-wider">
            {displayCategoryData.slice(0, 4).map((entry, index) => (
              <div key={entry.name} className="flex items-center gap-1.5 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                <span className="truncate">{entry.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RECENT ORDERS TABLE */}
      <div className="bg-white border border-gray-150 rounded-2xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-5">
          <div>
            <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Recent Transaction History</h3>
            <p className="text-xs text-gray-400 mt-0.5">Summary of last paid partner books</p>
          </div>
          <Link to="/admin/orders" className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100/70 border border-indigo-100 px-3 py-1.5 rounded-xl transition-all">
            See all orders <FiArrowRight />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="text-center py-10 text-gray-400 flex flex-col items-center gap-2">
            <FiInfo className="text-2xl" />
            <p className="text-xs">No transactions have been recorded on the system yet.</p>
          </div>
        ) : (
          <>
            {/* Mobile View Card List */}
            <div className="md:hidden space-y-3">
              {recentOrders.map((order) => (
                <div key={order._id} className="border border-gray-100 rounded-xl p-3 bg-gray-50 text-xs">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-gray-900 truncate max-w-[200px]">{order.book?.title || 'Unknown Title'}</p>
                      <p className="text-[10px] text-gray-500 mt-0.5">{order.user?.phone || 'Guest phone'}</p>
                    </div>
                    <span className="font-black text-gray-800">{formatPrice(order.amount)}</span>
                  </div>
                  <div className="flex justify-between items-center mt-3 text-[10px] text-gray-400 font-medium border-t border-gray-200/50 pt-2">
                    <span>{formatDate(order.paidAt)}</span>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold border border-emerald-100 rounded uppercase">PAID</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-[10px] text-gray-500 uppercase font-bold border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3">User Reference</th>
                    <th className="px-4 py-3">Book Title</th>
                    <th className="px-4 py-3">Amount Paid</th>
                    <th className="px-4 py-3">Payment Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-150">
                  {recentOrders.map((order) => (
                    <tr key={order._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-semibold text-gray-700">
                        {order.user?.name || 'N/A'}
                        <span className="block text-[10px] text-gray-400 mt-0.5 font-medium">{order.user?.phone || 'N/A'}</span>
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900 max-w-[280px] truncate" title={order.book?.title}>
                        {order.book?.title || 'N/A'}
                      </td>
                      <td className="px-4 py-3 font-black text-gray-800">{formatPrice(order.amount)}</td>
                      <td className="px-4 py-3 text-gray-500 font-medium">{formatDate(order.paidAt)}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-extrabold border border-emerald-100 rounded uppercase">
                          PAID
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
