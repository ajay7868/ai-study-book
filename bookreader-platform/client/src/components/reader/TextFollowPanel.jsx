import { useState, useEffect, useRef } from 'react';
import { getPageText } from '../../api/aiApi';
import { FiX, FiType } from 'react-icons/fi';

const TextFollowPanel = ({ bookId, currentPage, currentSentenceIndex, isOpen, onClose }) => {
  const [sentences, setSentences] = useState([]);
  const [loading, setLoading] = useState(false);
  const activeRef = useRef(null);

  // Fetch page text and split into sentences
  useEffect(() => {
    if (!isOpen || !bookId || !currentPage) return;

    const fetchText = async () => {
      setLoading(true);
      try {
        const res = await getPageText(bookId, currentPage);
        const text = res.data.data.text || '';
        const split = text
          .split(/(?<=[.!?])\s+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        setSentences(split);
      } catch {
        setSentences([]);
      } finally {
        setLoading(false);
      }
    };

    fetchText();
  }, [isOpen, bookId, currentPage]);

  // Auto-scroll to active sentence
  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentSentenceIndex]);

  if (!isOpen) return null;

  return (
    <div className="fixed left-0 bottom-16 w-full sm:w-96 sm:left-4 max-h-60 bg-gray-800/95 backdrop-blur-sm border border-gray-700 rounded-xl shadow-2xl z-20 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700 shrink-0">
        <div className="flex items-center gap-2">
          <FiType className="text-indigo-400 text-sm" />
          <span className="text-gray-300 text-xs font-medium">Page Text - Follow Along</span>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white p-1 min-w-[44px] min-h-[44px] flex items-center justify-center"
          aria-label="Close text panel"
        >
          <FiX className="text-sm" />
        </button>
      </div>

      {/* Text content */}
      <div className="flex-1 overflow-y-auto p-3" aria-live="polite">
        {loading && (
          <p className="text-gray-500 text-xs text-center py-4">Extracting text...</p>
        )}

        {!loading && sentences.length === 0 && (
          <p className="text-gray-500 text-xs text-center py-4">No text found on this page</p>
        )}

        {sentences.map((sentence, idx) => (
          <span
            key={idx}
            ref={idx === currentSentenceIndex ? activeRef : null}
            className={`inline text-sm leading-relaxed transition-colors duration-200 ${
              idx === currentSentenceIndex
                ? 'bg-indigo-500/30 text-white rounded px-0.5'
                : idx < currentSentenceIndex
                  ? 'text-gray-500'
                  : 'text-gray-300'
            }`}
          >
            {sentence}{' '}
          </span>
        ))}
      </div>
    </div>
  );
};

export default TextFollowPanel;
