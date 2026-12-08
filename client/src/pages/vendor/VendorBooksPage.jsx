import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getVendorBooks, deleteVendorBook, tagVendorPyq } from '../../api/vendorApi';
import PyqTagForm from '../../components/books/PyqTagForm';
import { getUniversityBooks, deleteUniversityBook, setBookVisibility } from '../../api/universityApi';
import { formatPrice } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiTrash2, FiEyeOff, FiGlobe } from 'react-icons/fi';

const STATUS_COLORS = {
  approved: 'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  rejected: 'bg-red-100 text-red-700',
};

const VISIBILITY_COLORS = {
  private: 'bg-yellow-100 text-yellow-700',
  public_free: 'bg-green-100 text-green-700',
  public_paid: 'bg-blue-100 text-blue-700',
};

const VISIBILITY_LABELS = {
  private: 'Private',
  public_free: 'Public Free',
  public_paid: 'Public Paid',
};

const VendorBooksPage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const vendor = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('vendor') || '{}'); } catch { return {}; }
  }, []);
  const isUniversity = vendor.businessType === 'institution';

  const fetch = useCallback(async () => {
    try {
      const res = isUniversity ? await getUniversityBooks() : await getVendorBooks();
      setBooks(res.data.data.books);
    } catch { toast.error('Failed to load books'); }
    finally { setLoading(false); }
  }, [isUniversity]);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      isUniversity ? await deleteUniversityBook(id) : await deleteVendorBook(id);
      toast.success('Book deleted');
      fetch();
    } catch { toast.error('Failed to delete'); }
  };

  const handleToggleVisibility = async (id, currentVisibility) => {
    const next = currentVisibility === 'private' ? 'public_free' : 'private';
    try {
      await setBookVisibility(id, { visibility: next });
      toast.success(`Visibility changed to ${VISIBILITY_LABELS[next]}`);
      fetch();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Books</h1>
        <Link to="/vendor/books/upload" className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> Upload Book
        </Link>
      </div>

      {books.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg mb-2">No books uploaded yet</p>
          <Link to="/vendor/books/upload" className="text-indigo-600 font-medium">Upload your first book</Link>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50">
              <tr className="text-left text-gray-500">
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Pages</th>
                {isUniversity && <th className="px-4 py-3">Visibility</th>}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {books.map((book) => (
                <tr key={book._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {book.title}
                    <PyqTagForm bookId={book._id} onTag={tagVendorPyq} />
                  </td>
                  <td className="px-4 py-3">{book.isFree ? <span className="text-green-600">Free</span> : formatPrice(book.price)}</td>
                  <td className="px-4 py-3 text-gray-600">{book.totalPages}</td>
                  {isUniversity && (
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 text-xs rounded-full ${VISIBILITY_COLORS[book.visibility] || 'bg-gray-100 text-gray-600'}`}>
                        {VISIBILITY_LABELS[book.visibility] || book.visibility || 'N/A'}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs rounded-full ${STATUS_COLORS[book.approvalStatus] || ''}`}>
                      {book.approvalStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {isUniversity && (
                        <button onClick={() => handleToggleVisibility(book._id, book.visibility)}
                          title={book.visibility === 'private' ? 'Make Public' : 'Make Private'}
                          className="p-1.5 text-gray-400 hover:text-blue-600 rounded">
                          {book.visibility === 'private' ? <FiGlobe /> : <FiEyeOff />}
                        </button>
                      )}
                      <button onClick={() => handleDelete(book._id, book.title)} className="p-1.5 text-red-600 hover:bg-red-50 rounded">
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default VendorBooksPage;
