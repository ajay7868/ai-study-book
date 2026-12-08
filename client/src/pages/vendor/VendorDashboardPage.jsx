import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getVendorDashboard, getVendorRevenueAnalytics } from '../../api/vendorApi';
import { getUniversityAnalytics } from '../../api/universityApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import {
  FiBook, FiShoppingCart, FiDollarSign, FiClock, FiUsers,
  FiUserCheck, FiUpload, FiTrendingUp, FiInfo,
} from 'react-icons/fi';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, Legend } from 'recharts';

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

const VendorDashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [revenueData, setRevenueData] = useState([]);
  const [uniStats, setUniStats] = useState(null);
  const [readingProof, setReadingProof] = useState([]);
  const [loading, setLoading] = useState(true);

  const vendor = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('vendor') || '{}');
    } catch {
      return {};
    }
  }, []);

  const isUniversity = vendor.businessType === 'institution';

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const promises = [getVendorDashboard(), getVendorRevenueAnalytics()];
        if (isUniversity) {
          promises.push(getUniversityAnalytics());
        }
        const [dashRes, revRes, uniRes] = await Promise.all(promises);

        setStats(dashRes.data.data.stats);
        setOrders(dashRes.data.data.recentOrders || []);
        setReadingProof(dashRes.data.data.readingProof || []);
        setRevenueData(revRes.data.data.revenue || []);

        if (uniRes) {
          setUniStats(uniRes.data.data.stats);
        }
      } catch (err) {
        console.error('Dashboard load failed:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [isUniversity]);

  if (loading) return <Loader />;

  // Mock data if database is fresh / empty
  const displayRevenueData = revenueData.length > 0 ? revenueData.map(d => ({
    ...d,
    revenue: d.revenue / 100, // convert paise to Rupees
    earnings: d.earnings / 100,
  })) : [
    { month: 'Jan', revenue: 400, earnings: 280 },
    { month: 'Feb', revenue: 1200, earnings: 840 },
    { month: 'Mar', revenue: 900, earnings: 630 },
    { month: 'Apr', revenue: 2200, earnings: 1540 },
    { month: 'May', revenue: (stats?.totalSales ? (stats.totalEarnings / 100) * 1.4 : 3500), earnings: (stats?.totalEarnings ? stats.totalEarnings / 100 : 2450) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            {isUniversity ? 'University Portal Dashboard' : 'Partner Dashboard'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor document catalog analytics, sales trends, net payouts, and group distributions.
          </p>
        </div>
        <Link
          to="/vendor/books/upload"
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-md shadow-indigo-100"
        >
          <FiUpload className="text-sm" /> Upload Document
        </Link>
      </div>

      {/* CORE PARTNER STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          icon={FiBook}
          label="Total Books"
          value={stats?.totalBooks || 0}
          trend="+8.2%"
          trendType="up"
          colorClass="bg-blue-500/10 text-blue-600 border-blue-500/20"
        />
        <StatCard
          icon={FiShoppingCart}
          label="Total Sales"
          value={stats?.totalSales || 0}
          trend="+14.5%"
          trendType="up"
          colorClass="bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
        />
        <StatCard
          icon={FiDollarSign}
          label="Total Earnings"
          value={formatPrice(stats?.totalEarnings || 0)}
          trend="+12.1%"
          trendType="up"
          colorClass="bg-purple-500/10 text-purple-600 border-purple-500/20"
        />
        <StatCard
          icon={FiClock}
          label="Pending Payout"
          value={formatPrice(stats?.pendingPayout || 0)}
          trend={null}
          colorClass="bg-amber-500/10 text-amber-600 border-amber-500/20"
        />
      </div>

      {/* UNIVERSITY SPECIFIC STATS */}
      {isUniversity && uniStats && (
        <div className="border-t border-gray-150 pt-6">
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-1.5">
            <FiInfo /> Institutional Overview
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard
              icon={FiUserCheck}
              label="Registered Teachers"
              value={uniStats.totalTeachers || 0}
              trend={null}
              colorClass="bg-teal-500/10 text-teal-600 border-teal-500/20"
            />
            <StatCard
              icon={FiUsers}
              label="Enrolled Students"
              value={uniStats.enrolledStudents || 0}
              trend="+18.5%"
              trendType="up"
              colorClass="bg-cyan-500/10 text-cyan-600 border-cyan-500/20"
            />
            <StatCard
              icon={FiBook}
              label="Syllabus Books Live"
              value={uniStats.activeBooks || 0}
              trend={null}
              colorClass="bg-indigo-500/10 text-indigo-600 border-indigo-500/20"
            />
          </div>
        </div>
      )}

      {/* COMMISSION INFO INFOBOX */}
      <div className="bg-indigo-50/40 border border-indigo-100/50 rounded-2xl p-4 flex items-start sm:items-center gap-3">
        <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-xl border border-indigo-500/20 shrink-0">
          <FiDollarSign className="text-lg" />
        </div>
        <p className="text-xs text-indigo-950 font-medium">
          Platform commission: <span className="font-extrabold text-indigo-700">{stats?.commissionRate || 30}%</span> — You keep{' '}
          <span className="font-black text-emerald-700">{100 - (stats?.commissionRate || 30)}%</span> net share of every transaction.
        </p>
      </div>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <h2 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Reading proof</h2>
        <p className="text-xs text-gray-500 mt-1">Buyers and how far they read. Counts only.</p>
        {readingProof.length === 0 ? (
          <p className="text-sm text-gray-500 mt-4">No books yet.</p>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-2 pr-3">Book</th>
                  <th className="py-2 pr-3">Bought</th>
                  <th className="py-2 pr-3">25%</th>
                  <th className="py-2 pr-3">50%</th>
                  <th className="py-2 pr-3">100%</th>
                  <th className="py-2 pr-3">Most doubts</th>
                  <th className="py-2">Most bookmarks</th>
                </tr>
              </thead>
              <tbody>
                {readingProof.map((book) => (
                  <tr key={book.bookId} className="border-t border-gray-100">
                    <td className="py-2 pr-3 font-medium text-gray-900">{book.title}</td>
                    <td className="py-2 pr-3">{book.bought}</td>
                    <td className="py-2 pr-3">{book.reached25}</td>
                    <td className="py-2 pr-3">{book.reached50}</td>
                    <td className="py-2 pr-3">{book.reached100}</td>
                    <td className="py-2 pr-3">
                      {(book.topDoubtPages || []).map((row) => `p.${row.pageNumber} (${row.count})`).join(', ') || '—'}
                    </td>
                    <td className="py-2">
                      {(book.topBookmarkPages || []).map((row) => `p.${row.pageNumber} (${row.count})`).join(', ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* REVENUE CHART & RECENT SALES SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue Trends Chart */}
        <div className="lg:col-span-8 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Revenue & Earnings Trend</h3>
              <p className="text-xs text-gray-400 mt-0.5">Gross book sales volume vs net partner payout splits</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={displayRevenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}
                  labelStyle={{ fontWeight: 'bold', fontSize: '11px', color: '#111827' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="revenue" stroke="#8b5cf6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSales)" name="Gross Sales (₹)" />
                <Area type="monotone" dataKey="earnings" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorEarnings)" name="Net Earnings (₹)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Transactions List */}
        <div className="lg:col-span-4 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="mb-4">
            <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider">Recent Sales</h3>
            <p className="text-xs text-gray-400 mt-0.5">Logs of last book payments</p>
          </div>

          {orders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400 py-12">
              <FiShoppingCart className="text-3xl mb-2" />
              <p className="text-xs">No sales recorded yet. Upload a document to launch!</p>
            </div>
          ) : (
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[290px] pr-1">
              {orders.slice(0, 5).map((o) => (
                <div key={o._id} className="p-3 bg-gray-50 border border-gray-100 rounded-xl flex justify-between items-center text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 truncate max-w-[155px]">{o.book?.title || 'Unknown Title'}</p>
                    <p className="text-[10px] text-gray-500 mt-0.5">{formatDate(o.paidAt)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-emerald-700">{formatPrice(o.vendorEarning || o.amount)}</p>
                    <p className="text-[9px] text-gray-400 mt-0.5">Net Payout</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VendorDashboardPage;
