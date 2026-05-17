import { useEffect, useMemo, useState } from 'react';
import { FiMessageCircle, FiSend } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Loader from '../../components/common/Loader';
import { addTeacherQAReply, getTeacherQA } from '../../api/teacherApi';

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

const TeacherQAPage = () => {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('pending');
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  const totalCount = useMemo(() => questions.length, [questions]);

  const fetchQuestions = async (nextStatus = status) => {
    setLoading(true);
    try {
      const res = await getTeacherQA({ status: nextStatus });
      setQuestions(res.data?.data?.questions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load Q&A');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const handleSubmitReply = async (qaId) => {
    const content = String(answerDrafts[qaId] || '').trim();
    if (!content) return;
    setSubmittingId(qaId);
    try {
      await addTeacherQAReply(qaId, content);
      setAnswerDrafts((prev) => ({ ...prev, [qaId]: '' }));
      toast.success('Reply posted');
      fetchQuestions(status);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to post reply');
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) return <Loader />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <FiMessageCircle className="text-xl text-emerald-600" />
          <h1 className="text-2xl font-bold text-gray-900">Student Q&A Inbox</h1>
          <span className="text-xs font-semibold text-gray-500">({totalCount})</span>
        </div>

        <div className="flex items-center gap-2">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                status === option.value
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-gray-300 text-gray-700 hover:border-emerald-300'
              }`}
            >
              {option.label}
            </button>
          ))}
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
                    {qa.book?.title || 'Book'} - asked by {qa.user?.name || 'Reader'} on{' '}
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
                    Answered by {qa.answeredBy?.name || 'Responder'} on{' '}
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
                        {reply.teacher?.name || reply.vendor?.name || reply.admin?.name || reply.user?.name || 'User'} - {new Date(reply.createdAt).toLocaleDateString()}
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
                  placeholder={qa.answer ? 'Add to discussion thread...' : 'Write first reply to start discussion...'}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                  maxLength={2000}
                />
                <button
                  type="button"
                  onClick={() => handleSubmitReply(qa._id)}
                  disabled={submittingId === qa._id || !String(answerDrafts[qa._id] || '').trim()}
                  className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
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

export default TeacherQAPage;
