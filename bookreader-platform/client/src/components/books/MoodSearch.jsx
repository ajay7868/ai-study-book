import { useState } from 'react';
import { moodSearch } from '../../api/bookApi';
import BookGrid from './BookGrid';
import { FiSearch, FiZap, FiX } from 'react-icons/fi';

const MOOD_SUGGESTIONS = [
  'Something light and fun to read',
  'Help me prepare for exams',
  'I want to learn programming',
  'Inspire me with great stories',
  'Technical books for engineering',
];

const MoodSearch = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [interpretation, setInterpretation] = useState(null);

  const handleSearch = async (searchQuery) => {
    const q = searchQuery || query;
    if (!q.trim()) return;

    setLoading(true);
    try {
      const res = await moodSearch(q.trim());
      const data = res.data.data;
      setResults(data.books);
      setInterpretation(data.interpretation);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setQuery('');
    setResults(null);
    setInterpretation(null);
  };

  return (
    <div className="mb-6">
      {/* Search input */}
      <div className="relative">
        <div className="flex items-center gap-2 mb-2">
          <FiZap className="text-amber-500" />
          <span className="text-sm font-medium text-gray-700">AI Mood Search</span>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Describe what you're in the mood to read..."
              className="w-full px-4 py-2.5 pr-10 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
            {query && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <FiX className="text-sm" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 text-sm font-medium"
          >
            <FiSearch className="text-sm" />
            {loading ? 'Searching...' : 'Search'}
          </button>
        </form>

        {/* Suggestions */}
        {!results && (
          <div className="flex flex-wrap gap-2 mt-3">
            {MOOD_SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => { setQuery(s); handleSearch(s); }}
                className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs rounded-full hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {results !== null && (
        <div className="mt-4">
          {interpretation?.mood && (
            <p className="text-sm text-gray-500 mb-3">
              Mood: <span className="text-indigo-600 font-medium capitalize">{interpretation.mood}</span>
              {interpretation.keywords?.length > 0 && (
                <> &middot; Keywords: {interpretation.keywords.join(', ')}</>
              )}
            </p>
          )}
          {results.length > 0 ? (
            <BookGrid books={results} />
          ) : (
            <p className="text-gray-500 text-sm text-center py-8">
              No books found matching that mood. Try a different description.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default MoodSearch;
