import { useState, useEffect, useCallback } from 'react';
import { getBookQA, askAuthorQuestion, addQAReply, upvoteQA } from '../../api/authorQAApi';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { FiMessageCircle, FiThumbsUp, FiSend, FiChevronDown, FiChevronUp } from 'react-icons/fi';

const statusLabelMap = {
  pending: 'Waiting for response',
  answered: 'Answered',
  closed: 'Closed',
};

const statusClassMap = {
  pending: 'bg-amber-100 text-amber-700',
  answered: 'bg-green-100 text-green-700',
  closed: 'bg-gray-100 text-gray-600',
};

const getResponderLabel = (qa) => {
  if (qa?.answeredByModel === 'Teacher') return 'Teacher';
  if (qa?.answeredByModel === 'Vendor') return 'Publisher';
  if (qa?.answeredByModel === 'Admin') return 'Manager';
  return 'Responder';
};

const getReplyAuthorLabel = (reply) => {
  if (reply?.teacher) return `Teacher${reply.teacher?.name ? ` (${reply.teacher.name})` : ''}`;
  if (reply?.vendor) return `Publisher${reply.vendor?.name ? ` (${reply.vendor.name})` : ''}`;
  if (reply?.admin) return `Manager${reply.admin?.name ? ` (${reply.admin.name})` : ''}`;
  return reply?.user?.name || 'Reader';
};

const AuthorQASection = ({ bookId }) => {
  const { isAuthenticated } = useAuth();
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newQuestion, setNewQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyingId, setReplyingId] = useState(null);

  const fetchQA = useCallback(async () => {
    try {
      const res = await getBookQA(bookId);
      setQuestions(res.data.data.questions || []);
    } catch {
      toast.error('Unable to load Q&A right now');
    } finally {
      setLoading(false);
    }
  }, [bookId]);

  useEffect(() => {
    fetchQA();
  }, [fetchQA]);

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
    const replyText = String(replyDrafts[qaId] || '').trim();
    if (!replyText) return;
    setReplyingId(qaId);
    try {
      await addQAReply(qaId, replyText);
      setReplyDrafts((prev) => ({ ...prev, [qaId]: '' }));
      fetchQA();
      toast.success('Reply added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add reply');
    } finally {
      setReplyingId(null);
    }
  };

  const handleInsertMention = (qaId, mentionToken) => {
    setReplyDrafts((prev) => {
      const current = String(prev[qaId] || '');
      const next = current.trim().length === 0
        ? `${mentionToken} `
        : `${current}${current.endsWith(' ') ? '' : ' '}${mentionToken} `;
      return { ...prev, [qaId]: next };
    });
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
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    statusClassMap[qa.status] || statusClassMap.pending
                  }`}>
                    {statusLabelMap[qa.status] || qa.status}
                  </span>
                </div>
              </div>

              {/* Answer */}
              {qa.answer && (
                <div className="mt-3 pl-4 border-l-2 border-indigo-400">
                  <p className="text-sm text-gray-700">{qa.answer}</p>
                  <p className="text-xs text-indigo-600 mt-1">
                    {qa.answeredBy?.name || getResponderLabel(qa)} ({getResponderLabel(qa)}) &middot;{' '}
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
                        {getReplyAuthorLabel(reply)} &middot;{' '}
                        {new Date(reply.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                  {isAuthenticated && (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: 'Teacher', token: '@teacher' },
                          { label: 'Publisher', token: '@publisher' },
                          { label: 'Manager', token: '@manager' },
                        ].map((mention) => (
                          <button
                            key={mention.token}
                            type="button"
                            onClick={() => handleInsertMention(qa._id, mention.token)}
                            className="px-2 py-1 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-700 text-[10px] font-semibold hover:bg-indigo-100"
                          >
                            {mention.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyDrafts[qa._id] || ''}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [qa._id]: e.target.value }))}
                        placeholder="Add a reply..."
                        className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
                        maxLength={1000}
                      />
                      <button
                        type="button"
                        onClick={() => handleReply(qa._id)}
                        disabled={replyingId === qa._id || !String(replyDrafts[qa._id] || '').trim()}
                        className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs disabled:opacity-50"
                      >
                        {replyingId === qa._id ? 'Posting...' : 'Reply'}
                      </button>
                      </div>
                    </div>
                  )}
                  {isAuthenticated && (
                    <p className="text-[10px] text-gray-400">
                      Mention roles: @teacher, @publisher, @manager
                    </p>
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
