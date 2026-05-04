import { useState, useEffect } from 'react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { FiBarChart2, FiTrendingUp, FiDollarSign } from 'react-icons/fi';
import api from '../../api/axiosInstance';

const VendorAnalyticsPage = () => {
  const [reads, setReads] = useState([]);
  const [revenue, setRevenue] = useState([]);
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState('');
  const [dropoff, setDropoff] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/vendor/analytics/reads'),
      api.get('/vendor/analytics/revenue'),
      api.get('/vendor/books'),
    ])
      .then(([readsRes, revenueRes, booksRes]) => {
        setReads(readsRes.data.data.reads || []);
        setRevenue(revenueRes.data.data.revenue || []);
        setBooks(booksRes.data.data.books || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const fetchDropoff = async (bookId) => {
    setSelectedBook(bookId);
    if (!bookId) { setDropoff(null); return; }
    try {
      const res = await api.get(`/vendor/analytics/dropoff/${bookId}`);
      setDropoff(res.data.data);
    } catch {
      setDropoff(null);
    }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Loading analytics...</div>;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>

      {/* Reads over time */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FiBarChart2 className="text-indigo-600" />
          <h2 className="font-semibold text-gray-900">Daily Reads (Last 30 Days)</h2>
        </div>
        {reads.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={reads}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#6366f1" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-gray-500 text-sm text-center py-8">No reading data yet</p>
        )}
      </div>

      {/* Revenue trends */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FiDollarSign className="text-green-600" />
          <h2 className="font-semibold text-gray-900">Monthly Revenue</h2>
        </div>
        {revenue.length > 0 ? (
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="earnings" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="Earnings" />
              <Line type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} name="Revenue" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-gray-500 text-sm text-center py-8">No revenue data yet</p>
        )}
      </div>

      {/* Drop-off analysis */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <FiTrendingUp className="text-amber-600" />
          <h2 className="font-semibold text-gray-900">Reader Drop-off Analysis</h2>
        </div>

        <select
          value={selectedBook}
          onChange={(e) => fetchDropoff(e.target.value)}
          className="mb-4 px-3 py-2 border border-gray-300 rounded-lg text-sm w-full max-w-md"
        >
          <option value="">Select a book to analyze...</option>
          {books.map((b) => (
            <option key={b._id} value={b._id}>{b.title}</option>
          ))}
        </select>

        {dropoff && (
          <>
            <p className="text-sm text-gray-600 mb-3">
              {dropoff.bookTitle} &middot; {dropoff.totalPages} pages &middot; {dropoff.completedCount} completed
            </p>
            {dropoff.dropoff.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={dropoff.dropoff}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="page" tick={{ fontSize: 10 }} label={{ value: 'Page', position: 'insideBottom', offset: -5, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'Readers', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="readers" fill="#f59e0b" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-500 text-sm text-center py-4">No drop-off data for this book</p>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default VendorAnalyticsPage;
