import { useState } from 'react';
import toast from 'react-hot-toast';
import { FiMessageSquare, FiX } from 'react-icons/fi';
import { submitFeedback } from '../../api/feedbackApi';

const FeedbackWidget = () => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ category: 'other', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.message || form.message.trim().length < 5) {
      toast.error('Please add a bit more detail');
      return;
    }

    setLoading(true);
    try {
      await submitFeedback({
        ...form,
        path: window.location.pathname,
      });
      toast.success('Thanks, feedback sent');
      setOpen(false);
      setForm({ category: 'other', message: '' });
    } catch {
      toast.error('Could not send feedback');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 right-4 md:bottom-6 z-40 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700"
      >
        <FiMessageSquare />
        Feedback
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-gray-900">Share feedback</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="other">General</option>
                <option value="bug">Bug</option>
                <option value="ui">UI</option>
                <option value="idea">Idea</option>
              </select>
              <textarea
                rows={4}
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                placeholder="What should we improve before launch?"
                maxLength={1200}
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? 'Sending...' : 'Send feedback'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default FeedbackWidget;
