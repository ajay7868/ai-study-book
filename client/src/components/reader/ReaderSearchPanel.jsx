import { useMemo, useState } from 'react';
import { FiSearch, FiX, FiArrowRight } from 'react-icons/fi';

const ReaderSearchPanel = ({ isOpen, onClose, onSearch, onPageJump }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const trimmed = useMemo(() => query.trim(), [query]);

  const runSearch = async () => {
    if (!trimmed) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const rows = await onSearch(trimmed);
      setResults(Array.isArray(rows) ? rows : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-14 bottom-0 w-full sm:w-[380px] bg-gray-900/98 border-l border-gray-700 z-30 p-3 sm:p-4 overflow-y-auto">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm sm:text-base text-white font-semibold flex items-center gap-2">
          <FiSearch /> Search In Book
        </h3>
        <button onClick={onClose} className="p-2 text-gray-400 hover:text-white" title="Close search">
          <FiX />
        </button>
      </div>

      <div className="flex gap-2 mb-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') runSearch();
          }}
          placeholder="Search keyword, phrase..."
          className="flex-1 px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-100 placeholder:text-gray-500 outline-none focus:border-indigo-500 text-sm"
        />
        <button
          onClick={runSearch}
          disabled={loading || !trimmed}
          className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm disabled:opacity-50"
        >
          Find
        </button>
      </div>

      {loading && <p className="text-xs text-gray-400">Searching...</p>}
      {!loading && trimmed && results.length === 0 && (
        <p className="text-xs text-gray-500">No matches found for this query.</p>
      )}

      <div className="space-y-2">
        {results.map((r, idx) => (
          <button
            key={`${r.pageNumber}-${idx}`}
            onClick={() => {
              onPageJump?.(r.pageNumber);
              onClose?.();
            }}
            className="w-full text-left p-3 rounded-lg bg-gray-800/80 hover:bg-gray-700/70 border border-gray-700"
          >
            <div className="flex items-center justify-between text-xs text-indigo-300">
              <span>{r.locked ? `Page ${r.pageNumber}, locked` : `Page ${r.pageNumber}`}</span>
              <FiArrowRight />
            </div>
            {!r.locked && (
              <p className="text-xs sm:text-sm text-gray-200 mt-1">{r.snippet || 'Match found on this page.'}</p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ReaderSearchPanel;
