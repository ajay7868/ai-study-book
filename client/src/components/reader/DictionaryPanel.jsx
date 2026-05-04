import { useState, useRef } from 'react';
import { defineWord } from '../../api/aiApi';
import { FiSearch, FiExternalLink, FiX, FiBook } from 'react-icons/fi';

const DictionaryPanel = ({ bookId, isOpen, onClose }) => {
  const [word, setWord] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const cache = useRef(new Map());
  const inputRef = useRef(null);

  const handleSearch = async (e) => {
    e?.preventDefault();
    const trimmed = word.trim().toLowerCase();
    if (!trimmed) return;

    // Check cache
    if (cache.current.has(trimmed)) {
      setResult(cache.current.get(trimmed));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await defineWord(bookId, trimmed);
      const data = res.data.data;
      cache.current.set(trimmed, data);
      setResult(data);
    } catch {
      setError('Failed to look up word. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed left-0 top-0 bottom-0 w-full sm:w-80 bg-gray-900 border-r border-gray-700 z-50 flex flex-col shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <FiBook className="text-indigo-400" />
          <h3 className="text-white font-medium text-sm">Dictionary</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-gray-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="p-3 border-b border-gray-700">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            placeholder="Type a word to look up..."
            className="w-full px-3 py-2 pr-10 bg-gray-800 border border-gray-600 rounded-lg text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500"
            autoFocus
          />
          <button
            type="submit"
            disabled={loading || !word.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white disabled:opacity-50"
          >
            <FiSearch />
          </button>
        </div>
      </form>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="text-center text-gray-400 text-sm py-8">
            Looking up definition...
          </div>
        )}

        {error && (
          <div className="text-red-400 text-sm text-center py-4">{error}</div>
        )}

        {result && !loading && (
          <div className="space-y-4">
            {/* Word & Phonetic */}
            <div>
              <h4 className="text-white text-lg font-semibold">{result.word}</h4>
              {result.phonetic && (
                <span className="text-gray-400 text-sm italic">{result.phonetic}</span>
              )}
              {result.partOfSpeech && (
                <span className="ml-2 text-indigo-400 text-xs bg-indigo-500/10 px-2 py-0.5 rounded">
                  {result.partOfSpeech}
                </span>
              )}
            </div>

            {/* Definition */}
            {result.definition && (
              <div>
                <label className="text-gray-500 text-xs uppercase tracking-wide">Definition</label>
                <p className="text-gray-200 text-sm mt-1">{result.definition}</p>
              </div>
            )}

            {/* Example */}
            {result.example && (
              <div>
                <label className="text-gray-500 text-xs uppercase tracking-wide">Example</label>
                <p className="text-gray-300 text-sm mt-1 italic border-l-2 border-indigo-500 pl-3">
                  {result.example}
                </p>
              </div>
            )}

            {/* Simple Explanation */}
            {result.simpleExplanation && (
              <div>
                <label className="text-gray-500 text-xs uppercase tracking-wide">Simple Explanation</label>
                <p className="text-gray-300 text-sm mt-1">{result.simpleExplanation}</p>
              </div>
            )}

            {/* Wikipedia Link */}
            <a
              href={`https://en.wikipedia.org/wiki/${encodeURIComponent(result.word)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 text-sm mt-2"
            >
              <FiExternalLink className="text-xs" />
              Look up on Wikipedia
            </a>
          </div>
        )}

        {!result && !loading && !error && (
          <div className="text-center text-gray-500 text-sm py-8">
            <FiBook className="text-3xl mx-auto mb-2 opacity-50" />
            <p>Search for a word to see its definition</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DictionaryPanel;
