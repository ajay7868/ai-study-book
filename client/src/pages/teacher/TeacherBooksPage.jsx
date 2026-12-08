import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getTeacherBooks, deleteTeacherBook, setTeacherBookVisibility, tagTeacherPyq } from '../../api/teacherApi';
import PyqTagForm from '../../components/books/PyqTagForm';
import Loader from '../../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiTrash2, FiEye, FiEyeOff, FiGlobe } from 'react-icons/fi';

const visibilityLabel = { private: 'Private', public_free: 'Public Free', public_paid: 'Public Paid' };
const visibilityColor = { private: 'bg-yellow-100 text-yellow-700', public_free: 'bg-green-100 text-green-700', public_paid: 'bg-blue-100 text-blue-700' };
const approvalColor = { approved: 'bg-green-100 text-green-700', pending: 'bg-yellow-100 text-yellow-700', rejected: 'bg-red-100 text-red-700' };

const TeacherBooksPage = () => {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});

  const fetchBooks = useCallback(async () => {
    try {
      const res = await getTeacherBooks({ page });
      setBooks(res.data.data.books);
      setPagination(res.data.data.pagination);
    } catch { toast.error('Failed to load books'); }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { fetchBooks(); }, [fetchBooks]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this book?')) return;
    try {
      await deleteTeacherBook(id);
      toast.success('Book deleted');
      fetchBooks();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleVisibility = async (id, currentVisibility) => {
    const next = currentVisibility === 'private' ? 'public_free' : 'private';
    try {
      await setTeacherBookVisibility(id, { visibility: next });
      toast.success(`Visibility changed to ${visibilityLabel[next]}`);
      fetchBooks();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Books</h1>
        <Link to="/teacher/books/upload"
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700">
          <FiPlus /> Upload Book
        </Link>
      </div>

      {books.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <p className="text-gray-500">No books yet. Upload your first book to get started!</p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-left text-gray-500 border-b bg-gray-50">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Stream / Semester</th>
                  <th className="px-4 py-3">Pages</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {books.map((book) => (
                  <tr key={book._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{book.title}</p>
                      <p className="text-xs text-gray-400">{book.author}</p>
                      <PyqTagForm bookId={book._id} onTag={tagTeacherPyq} />
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {book.stream?.name || '-'}
                      {book.semester && <span className="text-gray-400"> / {book.semester.name}</span>}
                    </td>
                    <td className="px-4 py-3">{book.totalPages}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${visibilityColor[book.visibility] || 'bg-gray-100 text-gray-600'}`}>
                        {visibilityLabel[book.visibility] || book.visibility}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${approvalColor[book.approvalStatus]}`}>
                        {book.approvalStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleVisibility(book._id, book.visibility)}
                          title={book.visibility === 'private' ? 'Make Public' : 'Make Private'}
                          className="p-1.5 text-gray-400 hover:text-blue-600 rounded">
                          {book.visibility === 'private' ? <FiGlobe /> : <FiEyeOff />}
                        </button>
                        <button onClick={() => handleDelete(book._id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded">
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="flex justify-center gap-2 p-4 border-t">
              <button onClick={() => setPage(page - 1)} disabled={page <= 1}
                className="px-3 py-1 text-sm border rounded disabled:opacity-50">Previous</button>
              <span className="px-3 py-1 text-sm text-gray-500">{page} / {pagination.pages}</span>
              <button onClick={() => setPage(page + 1)} disabled={page >= pagination.pages}
                className="px-3 py-1 text-sm border rounded disabled:opacity-50">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TeacherBooksPage;
