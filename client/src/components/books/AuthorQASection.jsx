import { useState, useEffect } from 'react';
import { getBookQA, askAuthorQuestion, addQAReply, upvoteQA } from '../../api/authorQAApi';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { FiMessageCircle, FiThumbsUp, FiSend, FiChevronDown, FiChevronUp } from 'react-icons/fi';

const AuthorQASection = ({ bookId }) => {
  const { isAuthenticated } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newQuestion, setNewQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [replyText, setReplyText] = useState('');

  const fetchQA = () => {
    getBookQA(bookId)
      .then((res) => setQuestions(res.data.data.questions || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchQA();
  }, [bookId]);

  const handleAsk = async (e) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    setSubmitting(true);
    try {
      await askAuthorQuestion(bookId, newQuestion.trim());
      setNewQuestion('');
      toast.success('Question submitted!');
      fetchQA();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit question');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (qaId) => {
    try {
      await upvoteQA(qaId);
      fetchQA();
    } catch { /* silent */ }
  };

  const handleReply = async (qaId) => {
    if (!replyText.trim()) return;
    try {
      await addQAReply(qaId, replyText.trim());
      setReplyText('');
      fetchQA();
      toast.success('Reply added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add reply');
    }
  };

  return (
    <div className="mt-8">
      <div className="flex items-center gap-2 mb-4">
        <FiMessageCircle className="text-indigo-600" />
        <h2 className="text-xl font-bold text-gray-900">Author Q&A</h2>
        <span className="text-gray-400 text-sm">({questions.length})</span>
      </div>

      {/* Ask question form */}
      {isAuthenticated && (
        <form onSubmit={handleAsk} className="flex gap-2 mb-6">
          <input
            type="text"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Ask the author a question..."
            className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:border-indigo-500"
            maxLength={1000}
          />
          <button
            type="submit"
            disabled={submitting || !newQuestion.trim()}
            className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50"
          >
            <FiSend />
          </button>
        </form>
      )}

      {/* Questions list */}
      {loading ? (
        <p className="text-gray-500 text-sm">Loading questions...</p>
      ) : questions.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-6">
          No questions yet. Be the first to ask!
        </p>
      ) : (
        <div className="space-y-3">
          {questions.map((qa) => (
            <div key={qa._id} className="bg-white border border-gray-200 rounded-xl p-4">
              {/* Question */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="text-sm text-gray-900 font-medium">{qa.question}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    by {qa.user?.name || 'Anonymous'} &middot;{' '}
                    {new Date(qa.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isAuthenticated && (
                    <button
                      onClick={() => handleUpvote(qa._id)}
                      className="flex items-center gap-1 text-gray-400 hover:text-indigo-600 text-xs"
                    >
                      <FiThumbsUp /> {qa.upvotes?.length || 0}
                    </button>
                  )}
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                    qa.status === 'answered' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {qa.status}
                  </span>
                </div>
              </div>

              {/* Answer */}
              {qa.answer && (
                <div className="mt-3 pl-4 border-l-2 border-indigo-400">
                  <p className="text-sm text-gray-700">{qa.answer}</p>
                  <p className="text-xs text-indigo-600 mt-1">
                    {qa.answeredBy?.name || 'Author'} &middot;{' '}
                    {qa.answeredAt && new Date(qa.answeredAt).toLocaleDateString()}
                  </p>
                </div>
              )}

              {/* Replies toggle */}
              {(qa.replies?.length > 0 || isAuthenticated) && (
                <button
                  onClick={() => setExpandedId(expandedId === qa._id ? null : qa._id)}
                  className="flex items-center gap-1 mt-3 text-xs text-gray-500 hover:text-gray-700"
                >
                  {expandedId === qa._id ? <FiChevronUp /> : <FiChevronDown />}
                  {qa.replies?.length || 0} replies
                </button>
              )}

              {/* Expanded replies */}
              {expandedId === qa._id && (
                <div className="mt-2 pl-4 space-y-2">
                  {qa.replies?.map((reply, idx) => (
                    <div key={idx} className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-700">{reply.content}</p>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {reply.user?.name || reply.vendor?.name || 'User'} &middot;{' '}
                        {new Date(reply.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                  {isAuthenticated && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Add a reply..."
                        className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                        maxLength={1000}
                      />
                      <button
                        onClick={() => handleReply(qa._id)}
                        disabled={!replyText.trim()}
                        className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs disabled:opacity-50"
                      >
                        Reply
                      </button>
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

export default AuthorQASection;
