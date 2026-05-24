import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { deleteBook } from '../../api/bookApi';
import { approveVendorBook, rejectVendorBook, restoreVendorBook } from '../../api/vendorApi';
import { formatPrice } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import api from '../../api/axiosInstance';
import { FiPlus, FiEdit, FiTrash2, FiCheck, FiX, FiRefreshCw } from 'react-icons/fi';

const STATUS_COLORS = {
  approved: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  rejected: 'bg-red-100 text-red-700',
};

const AdminBooksPage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState(''); // '', 'pending', 'approved', 'rejected'
  const [vendorFilter, setVendorFilter] = useState(''); // '', 'true', 'false'

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (filter) params.approvalStatus = filter;
      if (vendorFilter) params.vendor = vendorFilter;
      const res = await api.get('/admin/books', { params });
      setBooks(res.data.data.books);
    } catch {
      toast.error('Failed to load books');
    } finally {
      setLoading(false);
    }
  }, [filter, page, vendorFilter]);

  useEffect(() => {
    fetchBooks();
  }, [fetchBooks]);

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await deleteBook(id);
      toast.success('Book deleted');
      fetchBooks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete');
    }
  };

  const handleApprove = async (id) => {
    try { await approveVendorBook(id); toast.success('Book approved'); fetchBooks(); }
    catch { toast.error('Failed'); }
  };

  const handleReject = async (id) => {
    try { await rejectVendorBook(id); toast.success('Book rejected'); fetchBooks(); }
    catch { toast.error('Failed'); }
  };

  const handleRestore = async (id) => {
    try { await restoreVendorBook(id); toast.success('Book restored'); fetchBooks(); }
    catch { toast.error('Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Books</h1>
        <Link
          to="/admin/books/create"
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
        >
          <FiPlus /> Add Book
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-4">
        <div className="flex gap-2">
          <span className="text-xs text-gray-500 self-center">Status:</span>
          {['', 'approved', 'pending', 'rejected'].map((s) => (
            <button key={s} onClick={() => { setFilter(s); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-full ${filter === s ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {s || 'All'}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <span className="text-xs text-gray-500 self-center">Source:</span>
          {[['', 'All'], ['false', 'Platform'], ['true', 'Vendor']].map(([v, label]) => (
            <button key={v} onClick={() => { setVendorFilter(v); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-medium rounded-full ${vendorFilter === v ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[800px]">
          <thead className="bg-gray-50">
            <tr className="text-left text-gray-500">
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Author</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {books.map((book) => (
              <tr key={book._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{book.title}</td>
                <td className="px-4 py-3 text-gray-600">{book.author}</td>
                <td className="px-4 py-3 text-gray-600">{book.category?.name}</td>
                <td className="px-4 py-3">
                  {book.vendor ? (
                    <span className="text-xs text-indigo-600 font-medium">{book.vendor.businessName || book.vendor.name}</span>
                  ) : (
                    <span className="text-xs text-gray-400">Platform</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {book.isFree ? <span className="text-green-600 font-medium">Free</span> : formatPrice(book.price)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[book.approvalStatus] || 'bg-gray-100 text-gray-600'}`}>
                      {book.approvalStatus || 'approved'}
                    </span>
                    {!book.isPublished && (
                      <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-500">unpublished</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    {book.approvalStatus === 'pending' && (
                      <>
                        <button onClick={() => handleApprove(book._id)} className="p-1.5 text-green-600 hover:bg-green-50 rounded" title="Approve"><FiCheck /></button>
                        <button onClick={() => handleReject(book._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Reject"><FiX /></button>
                      </>
                    )}
                    {book.approvalStatus === 'rejected' && (
                      <button onClick={() => handleRestore(book._id)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Restore"><FiRefreshCw /></button>
                    )}
                    {(!book.vendor || book.approvalStatus === 'approved') && (
                      <Link to={`/admin/books/${book._id}/edit`} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded" title="Edit"><FiEdit /></Link>
                    )}
                    <button onClick={() => handleDelete(book._id, book.title)} className="p-1.5 text-red-600 hover:bg-red-50 rounded" title="Delete"><FiTrash2 /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminBooksPage;
