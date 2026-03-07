import { useState, useEffect } from 'react';
import api from '../../api/axiosInstance';
import toast from 'react-hot-toast';
import { FiTag, FiPlus, FiTrash2, FiToggleLeft, FiToggleRight } from 'react-icons/fi';

const VendorPromotionsPage = () => {
  const [promotions, setPromotions] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    bookId: '', type: 'percentage', value: '', startDate: '', endDate: '', title: '',
  });

  const fetchData = async () => {
    try {
      const [promoRes, booksRes] = await Promise.all([
        api.get('/vendor/promotions'),
        api.get('/vendor/books'),
      ]);
      setPromotions(promoRes.data.data.promotions || []);
      setBooks(booksRes.data.data.books || []);
    } catch { /* silent */ }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/vendor/promotions', {
        bookId: form.bookId,
        type: form.type,
        value: parseFloat(form.value),
        startDate: form.startDate,
        endDate: form.endDate,
        title: form.title,
      });
      toast.success('Promotion created!');
      setShowForm(false);
      setForm({ bookId: '', type: 'percentage', value: '', startDate: '', endDate: '', title: '' });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create promotion');
    }
  };

  const handleToggle = async (id, isActive) => {
    try {
      await api.put(`/vendor/promotions/${id}`, { isActive: !isActive });
      fetchData();
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/vendor/promotions/${id}`);
      setPromotions((prev) => prev.filter((p) => p._id !== id));
      toast.success('Promotion deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  if (loading) return <div className="text-center py-12 text-gray-500">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FiTag className="text-2xl text-red-500" />
          <h1 className="text-2xl font-bold text-gray-900">Promotions</h1>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
        >
          <FiPlus /> New Promotion
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3">
          <select value={form.bookId} onChange={(e) => setForm({ ...form, bookId: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required>
            <option value="">Select a book...</option>
            {books.map((b) => <option key={b._id} value={b._id}>{b.title} (Rs {b.price})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed_amount">Fixed Amount (Rs)</option>
            </select>
            <input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })}
              placeholder={form.type === 'percentage' ? 'e.g., 20' : 'e.g., 50'}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm" min={1} required />
          </div>
          <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Promotion title (e.g., Summer Sale!)" maxLength={100}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Start date</label>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">End date</label>
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" required />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700">Create</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm">Cancel</button>
          </div>
        </form>
      )}

      {/* Promotions list */}
      {promotions.length === 0 ? (
        <div className="text-center py-12">
          <FiTag className="text-4xl text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">No promotions yet. Create one to boost sales!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {promotions.map((promo) => {
            const isExpired = new Date(promo.endDate) < new Date();
            return (
              <div key={promo._id} className={`bg-white border rounded-xl p-4 ${isExpired ? 'border-gray-200 opacity-60' : 'border-gray-200'}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-sm">{promo.book?.title}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-red-600 font-bold text-sm">
                        {promo.type === 'percentage' ? `${promo.value}% OFF` : `Rs ${promo.value} OFF`}
                      </span>
                      {promo.title && <span className="text-gray-500 text-xs">- {promo.title}</span>}
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(promo.startDate).toLocaleDateString()} - {new Date(promo.endDate).toLocaleDateString()}
                      {isExpired && <span className="text-red-500 ml-2">Expired</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => handleToggle(promo._id, promo.isActive)}
                      className={`p-1 ${promo.isActive ? 'text-green-600' : 'text-gray-400'}`}
                      title={promo.isActive ? 'Active - click to deactivate' : 'Inactive - click to activate'}>
                      {promo.isActive ? <FiToggleRight className="text-xl" /> : <FiToggleLeft className="text-xl" />}
                    </button>
                    <button onClick={() => handleDelete(promo._id)} className="p-1 text-gray-400 hover:text-red-500">
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default VendorPromotionsPage;
