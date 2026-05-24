import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMyUniversities, getUniversityPrivateBooks, leaveUniversity } from '../api/studentUniversityApi';
import Loader from '../components/common/Loader';
import toast from 'react-hot-toast';
import { FiPlus, FiLogOut, FiBook, FiChevronDown, FiChevronRight } from 'react-icons/fi';

const MyUniversitiesPage = () => {
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedUni, setExpandedUni] = useState(null);
  const [books, setBooks] = useState({});
  const [booksLoading, setBooksLoading] = useState({});

  const fetchUniversities = async () => {
    try {
      const res = await getMyUniversities();
      setUniversities(res.data.data.universities);
    } catch { toast.error('Failed to load universities'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUniversities(); }, []);

  const toggleUni = async (uniId) => {
    if (expandedUni === uniId) {
      setExpandedUni(null);
      return;
    }
    setExpandedUni(uniId);
    if (!books[uniId]) {
      setBooksLoading((prev) => ({ ...prev, [uniId]: true }));
      try {
        const res = await getUniversityPrivateBooks(uniId);
        setBooks((prev) => ({ ...prev, [uniId]: res.data.data.books }));
      } catch { toast.error('Failed to load books'); }
      finally { setBooksLoading((prev) => ({ ...prev, [uniId]: false })); }
    }
  };

  const handleLeave = async (uniId) => {
    if (!confirm('Leave this university? You will lose access to private books.')) return;
    try {
      await leaveUniversity(uniId);
      toast.success('Left university');
      fetchUniversities();
      setBooks((prev) => { const n = { ...prev }; delete n[uniId]; return n; });
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <Loader />;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Universities</h1>
        <Link to="/join-university"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
          <FiPlus /> Join University
        </Link>
      </div>

      {universities.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <FiBook className="text-4xl text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 mb-4">You haven't joined any university yet.</p>
          <Link to="/join-university" className="text-indigo-600 font-medium hover:text-indigo-700">
            Join with invite code
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {universities.map((uni) => (
            <div key={uni.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-4 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleUni(uni.id)}>
                <div className="flex items-center gap-3 min-w-0">
                  {expandedUni === uni.id ? <FiChevronDown className="text-gray-400" /> : <FiChevronRight className="text-gray-400" />}
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{uni.name}</p>
                    {uni.description && <p className="text-xs text-gray-500 mt-0.5">{uni.description}</p>}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto" onClick={(e) => e.stopPropagation()}>
                  <span className="text-xs text-gray-400">Joined {new Date(uni.joinedAt).toLocaleDateString()}</span>
                  <button onClick={() => handleLeave(uni.id)} title="Leave university"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-red-400 hover:text-red-600 hover:bg-red-50 rounded"><FiLogOut /></button>
                </div>
              </div>

              {expandedUni === uni.id && (
                <div className="border-t border-gray-100 px-4 py-4 bg-gray-50">
                  {booksLoading[uni.id] ? (
                    <p className="text-sm text-gray-500">Loading books...</p>
                  ) : (books[uni.id] || []).length === 0 ? (
                    <p className="text-sm text-gray-500">No private books available yet.</p>
                  ) : (
                    <div className="grid gap-3">
                      {(books[uni.id] || []).map((book) => (
                        <Link key={book._id} to={`/books/${book.slug || book._id}`}
                          className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-100 hover:border-indigo-200 transition-colors">
                          {book.coverImage ? (
                            <img src={book.coverImage.startsWith('http') ? book.coverImage : `${import.meta.env.VITE_API_URL?.replace('/api', '')}/${book.coverImage}`}
                              alt="" className="w-12 h-16 object-cover rounded" />
                          ) : (
                            <div className="w-12 h-16 bg-gray-200 rounded flex items-center justify-center"><FiBook className="text-gray-400" /></div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900 truncate">{book.title}</p>
                            <p className="text-xs text-gray-500">{book.author}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {book.stream && <span className="text-xs bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded">{book.stream.name}</span>}
                              {book.semester && <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{book.semester.name}</span>}
                              {book.course && <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{book.course.name}</span>}
                            </div>
                          </div>
                          <span className="hidden sm:inline text-xs text-gray-400">{book.totalPages} pages</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyUniversitiesPage;
