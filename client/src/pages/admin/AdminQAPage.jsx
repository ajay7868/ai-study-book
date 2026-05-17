import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiMessageCircle, FiSend } from 'react-icons/fi';
import Loader from '../../components/common/Loader';
import { addAdminQAReply, getAdminQA } from '../../api/adminApi';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'answered', label: 'Answered' },
  { value: 'all', label: 'All' },
];

const statusBadgeClass = {
  pending: 'bg-amber-100 text-amber-700',
  answered: 'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-700',
};

const responderTypeLabel = (qa) => {
  if (qa.answeredByModel === 'Admin') return 'Manager';
  if (qa.answeredByModel === 'Teacher') return 'Teacher';
  if (qa.answeredByModel === 'Vendor') return 'Publisher';
  return 'Responder';
};

const AdminQAPage = () => {
  const [status, setStatus] = useState('pending');
  const [scope, setScope] = useState('all');
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [adminRole, setAdminRole] = useState('admin');

  useEffect(() => {
    try {
      const admin = JSON.parse(localStorage.getItem('admin') || '{}');
      if (admin?.role) {
        setAdminRole(admin.role);
      }
    } catch {
      setAdminRole('admin');
    }
  }, []);

  const fetchQuestions = async (nextStatus = status, nextScope = scope) => {
    setLoading(true);
    try {
      const res = await getAdminQA({ status: nextStatus, scope: nextScope });
      setQuestions(res.data?.data?.questions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load Q&A');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions(status, scope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, scope]);

  const handleReply = async (qaId) => {
    const content = String(answerDrafts[qaId] || '').trim();
    if (!content) return;

    setSubmittingId(qaId);
    try {
      await addAdminQAReply(qaId, content);
      setAnswerDrafts((prev) => ({ ...prev, [qaId]: '' }));
      toast.success('Reply posted');
      fetchQuestions(status, scope);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post reply');
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <FiMessageCircle className="text-xl text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Author Q&A</h1>
          <span className="text-xs text-gray-500 font-semibold">({questions.length})</span>
          <span className="text-[10px] px-2 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-100">
            Viewing: {scope === 'admin_books' ? 'Admin Uploaded' : 'All Books'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                status === option.value
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white border-gray-300 text-gray-700 hover:border-blue-300'
              }`}
            >
              {option.label}
            </button>
          ))}
          {adminRole === 'superadmin' && (
            <>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  scope === 'all'
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'bg-white border-gray-300 text-gray-700 hover:border-violet-300'
                }`}
              >
                All Books
              </button>
              <button
                type="button"
                onClick={() => setScope('admin_books')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  scope === 'admin_books'
                    ? 'bg-violet-600 border-violet-600 text-white'
                    : 'bg-white border-gray-300 text-gray-700 hover:border-violet-300'
                }`}
              >
                Admin Uploaded
              </button>
            </>
          )}
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-sm text-gray-500">
          No questions found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((qa) => (
            <div key={qa._id} className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{qa.question}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {qa.book?.title || 'Book'} by {qa.book?.author || 'Unknown'} - asked by {qa.user?.name || 'Reader'} on{' '}
                    {new Date(qa.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className={`text-[10px] px-2 py-1 rounded-full font-semibold ${statusBadgeClass[qa.status] || statusBadgeClass.pending}`}>
                  {qa.status}
                </span>
              </div>

              {qa.answer && (
                <div className="mt-3 border-l-2 border-green-500 pl-3">
                  <p className="text-sm text-gray-700">{qa.answer}</p>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Answered by {qa.answeredBy?.name || responderTypeLabel(qa)} ({responderTypeLabel(qa)}) on{' '}
                    {qa.answeredAt ? new Date(qa.answeredAt).toLocaleDateString() : '-'}
                  </p>
                </div>
              )}

              {qa.replies?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {qa.replies.map((reply, index) => (
                    <div key={`${qa._id}-${index}`} className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                      <p className="text-xs text-gray-700">{reply.content}</p>
                      <p className="text-[10px] text-gray-500 mt-1">
                        {reply.admin?.name || reply.teacher?.name || reply.vendor?.name || reply.user?.name || 'User'} - {new Date(reply.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={answerDrafts[qa._id] || ''}
                  onChange={(e) => setAnswerDrafts((prev) => ({ ...prev, [qa._id]: e.target.value }))}
                  placeholder={qa.answer ? 'Add to discussion thread...' : 'Write first manager reply...'}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500"
                  maxLength={2000}
                />
                <button
                  type="button"
                  onClick={() => handleReply(qa._id)}
                  disabled={submittingId === qa._id || !String(answerDrafts[qa._id] || '').trim()}
                  className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  <FiSend className="text-sm" />
                  Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminQAPage;
