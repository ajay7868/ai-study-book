import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { deleteBook } from '../../api/bookApi';
import { approveVendorBook, rejectVendorBook, restoreVendorBook } from '../../api/vendorApi';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import api from '../../api/axiosInstance';
import {
  FiPlus, FiEdit, FiTrash2, FiCheck, FiX, FiRefreshCw,
  FiSearch, FiBook, FiBookOpen, FiClock, FiFileText, FiTag, FiUser, FiInfo, FiDollarSign,
} from 'react-icons/fi';

const STATUS_COLORS = {
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  rejected: 'bg-rose-100 text-rose-800 border-rose-200',
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const BASE_URL = API_URL.replace('/api', '');

const getCoverUrl = (coverPath) => {
  if (!coverPath) return null;
  if (coverPath.startsWith('http://') || coverPath.startsWith('https://')) return coverPath;
  return `${BASE_URL}/uploads/${coverPath}`;
};

const AdminBooksPage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState(''); // '', 'pending', 'approved', 'rejected'
  const [vendorFilter, setVendorFilter] = useState(''); // '', 'true', 'false'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 30 };
      if (filter) params.approvalStatus = filter;
      if (vendorFilter) params.vendor = vendorFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await api.get('/admin/books', { params });
      setBooks(res.data.data.books);
    } catch {
      toast.error('Failed to load books');
    } finally {
      setLoading(false);
    }
  }, [filter, page, vendorFilter, searchQuery]);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchBooks();
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, filter, vendorFilter, page]);

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    try {
      await deleteBook(id);
      toast.success('Book deleted successfully');
      if (selectedBook?._id === id) setSelectedBook(null);
      fetchBooks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete book');
    }
  };

  const handleApprove = async (id) => {
    try {
      await approveVendorBook(id);
      toast.success('Book approved and published');
      fetchBooks();
      if (selectedBook?._id === id) {
        setSelectedBook((prev) => ({ ...prev, approvalStatus: 'approved', isPublished: true }));
      }
    } catch {
      toast.error('Failed to approve book');
    }
  };

  const handleReject = async (id) => {
    try {
      await rejectVendorBook(id);
      toast.success('Book submission rejected');
      fetchBooks();
      if (selectedBook?._id === id) {
        setSelectedBook((prev) => ({ ...prev, approvalStatus: 'rejected', isPublished: false }));
      }
    } catch {
      toast.error('Failed to reject book');
    }
  };

  const handleRestore = async (id) => {
    try {
      await restoreVendorBook(id);
      toast.success('Book submission restored');
      fetchBooks();
      if (selectedBook?._id === id) {
        setSelectedBook((prev) => ({ ...prev, approvalStatus: 'approved', isPublished: true }));
      }
    } catch {
      toast.error('Failed to restore book');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Ebook & Document Library</h1>
          <p className="text-sm text-gray-500 mt-1">Manage and preview platform-hosted textbooks, university study materials, and author publications.</p>
        </div>
        <Link
          to="/admin/books/create"
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-md shadow-indigo-100"
        >
          <FiPlus className="text-sm" /> Add New Book
        </Link>
      </div>

      {/* FILTER CONTROL BAR */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* SEARCH BAR */}
          <div className="md:col-span-6 relative">
            <FiSearch className="absolute left-3.5 top-3.5 text-gray-400 text-sm" />
            <input
              type="text"
              placeholder="Search by title, author or keyword..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            />
          </div>

          {/* STATUS PILLS */}
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Status</label>
            <select
              value={filter}
              onChange={(e) => { setFilter(e.target.value); setPage(1); }}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            >
              <option value="">All Statuses</option>
              <option value="approved">Approved & Published</option>
              <option value="pending">Pending Approval</option>
              <option value="rejected">Rejected Submissions</option>
            </select>
          </div>

          {/* SOURCE PILLS */}
          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">Source</label>
            <select
              value={vendorFilter}
              onChange={(e) => { setVendorFilter(e.target.value); setPage(1); }}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-xs font-semibold"
            >
              <option value="">All Sources</option>
              <option value="false">Platform Sourced</option>
              <option value="true">Partner Sourced</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* BOOKS TABLE */}
        <div className={`bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden ${selectedBook ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          {loading ? (
            <div className="py-12"><Loader /></div>
          ) : books.length === 0 ? (
            <div className="text-center py-12 text-gray-400">No books found in the library.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-bold border-b border-gray-100">
                  <tr>
                    <th className="px-5 py-4">Title / Author</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Source</th>
                    <th className="px-5 py-4">Price</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {books.map((b) => (
                    <tr
                      key={b._id}
                      onClick={() => setSelectedBook(b)}
                      className={`hover:bg-indigo-50/20 cursor-pointer transition-colors ${
                        selectedBook?._id === b._id ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900 text-sm">{b.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">by {b.author}</p>
                      </td>
                      <td className="px-5 py-4 text-xs font-semibold text-gray-600">{b.category?.name || 'N/A'}</td>
                      <td className="px-5 py-4 text-xs">
                        {b.vendor ? (
                          <span className="text-indigo-600 font-semibold">{b.vendor.businessName || b.vendor.name}</span>
                        ) : (
                          <span className="text-gray-400 font-medium">Platform</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs font-bold">
                        {b.isFree ? (
                          <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 border border-emerald-100 rounded">Free</span>
                        ) : (
                          formatPrice(b.price)
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-block px-2.5 py-1 text-[10px] font-bold rounded-full border uppercase tracking-wide ${STATUS_COLORS[b.approvalStatus] || 'bg-gray-100 text-gray-700'}`}>
                          {b.approvalStatus || 'approved'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* DETAILS SIDEBAR PANEL */}
        {selectedBook && (
          <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl shadow-md p-6 space-y-6 relative overflow-hidden animate-fade-in">
            <button
              onClick={() => setSelectedBook(null)}
              className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <FiX className="text-lg" />
            </button>

            {/* Cover and Primary Details */}
            <div className="flex gap-4 items-start">
              <div className="w-20 h-28 bg-gray-100 border border-gray-200 rounded-xl overflow-hidden shrink-0 flex items-center justify-center relative shadow-sm">
                {selectedBook.coverImage ? (
                  <img src={getCoverUrl(selectedBook.coverImage)} alt="" className="w-full h-full object-cover" />
                ) : (
                  <FiBook className="text-2xl text-gray-400" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-gray-900 leading-tight">{selectedBook.title}</h2>
                <p className="text-xs text-gray-500 mt-1 font-semibold">by {selectedBook.author}</p>
                <div className="flex items-center gap-1.5 mt-3 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                  <FiTag /> {selectedBook.category?.name || 'No Category'}
                </div>
              </div>
            </div>

            {/* Catalog Info Table */}
            <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-2xl text-xs border border-gray-100">
              <div>
                <p className="text-gray-400 font-medium flex items-center gap-1"><FiFileText /> Pages Count</p>
                <p className="text-gray-800 font-bold mt-1 text-sm">{selectedBook.totalPages || 0} pages</p>
              </div>
              <div>
                <p className="text-gray-400 font-medium flex items-center gap-1"><FiInfo /> Visibility</p>
                <p className="text-gray-800 font-bold mt-1 text-sm capitalize">{selectedBook.visibility || 'public'}</p>
              </div>
              <div>
                <p className="text-gray-400 font-medium flex items-center gap-1"><FiDollarSign /> Price Split</p>
                <p className="text-gray-800 font-bold mt-1 text-sm">
                  {selectedBook.isFree ? 'Free' : formatPrice(selectedBook.price)}
                </p>
              </div>
              <div>
                <p className="text-gray-400 font-medium flex items-center gap-1"><FiClock /> Added On</p>
                <p className="text-gray-800 font-bold mt-1 text-sm">{formatDate(selectedBook.createdAt)}</p>
              </div>
            </div>

            {/* Publisher/Source Info */}
            <div className="border-t border-gray-100 pt-5 space-y-2">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Publisher Information</h3>
              <div className="p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl text-xs space-y-1">
                {selectedBook.vendor ? (
                  <>
                    <p className="font-bold text-indigo-700">{selectedBook.vendor.businessName || selectedBook.vendor.name}</p>
                    <p className="text-gray-500">{selectedBook.vendor.email}</p>
                    <p className="text-gray-500">{selectedBook.vendor.phone}</p>
                  </>
                ) : (
                  <p className="font-bold text-gray-700">Platform Sourced (Original StudyWithPathShala Asset)</p>
                )}
              </div>
            </div>

            {/* Description Block */}
            {selectedBook.description && (
              <div className="border-t border-gray-100 pt-5 space-y-2">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Book Overview</h3>
                <p className="text-xs text-gray-600 leading-relaxed italic max-h-32 overflow-y-auto pr-1">
                  "{selectedBook.description}"
                </p>
              </div>
            )}

            {/* Action Bar */}
            <div className="border-t border-gray-100 pt-5 flex flex-wrap gap-2.5">
              {/* Approval controls for Vendor Books */}
              {selectedBook.approvalStatus === 'pending' && (
                <div className="w-full flex gap-3">
                  <button
                    onClick={() => handleReject(selectedBook._id)}
                    className="flex-1 py-2.5 border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                  >
                    <FiX /> Reject Book
                  </button>
                  <button
                    onClick={() => handleApprove(selectedBook._id)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                  >
                    <FiCheck /> Approve & Publish
                  </button>
                </div>
              )}

              {selectedBook.approvalStatus === 'rejected' && (
                <button
                  onClick={() => handleRestore(selectedBook._id)}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <FiRefreshCw /> Restore Book Submission
                </button>
              )}

              {/* Edit / Delete Buttons */}
              {(!selectedBook.vendor || selectedBook.approvalStatus === 'approved') && (
                <Link
                  to={`/admin/books/${selectedBook._id}/edit`}
                  className="flex-1 py-2.5 border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
                >
                  <FiEdit /> Edit Details
                </Link>
              )}
              <button
                onClick={() => handleDelete(selectedBook._id, selectedBook.title)}
                className="flex-1 py-2.5 border border-rose-100 hover:bg-rose-50 text-rose-600 font-bold rounded-xl transition-all text-xs flex items-center justify-center gap-1.5"
              >
                <FiTrash2 /> Delete Book
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminBooksPage;
