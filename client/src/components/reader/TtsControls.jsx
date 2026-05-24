import { useState, useEffect } from 'react';
import { getPageText } from '../../api/aiApi';
import { useReaderPreferences } from '../../context/ReaderPreferencesContext';
import useTts from '../../hooks/useTts';
import { FiPlay, FiPause, FiSquare, FiChevronDown, FiVolume2 } from 'react-icons/fi';

const TtsControls = ({ bookId, currentPage, isOpen, onClose: _onClose }) => {
  const { prefs, updatePref } = useReaderPreferences();
  const { voices, speaking, paused, currentSentenceIndex, sentences, speak, pause, resume, stop } = useTts();
  const [_pageText, setPageText] = useState('');
  const [loading, setLoading] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);

  const selectedVoice = prefs.ttsVoice;
  const speed = prefs.ttsSpeed;
  const language = prefs.ttsLanguage;

  // Find selected voice name
  const voiceName = voices.find((v) => v.voiceURI === selectedVoice)?.name || 'Default';

  // Fetch page text
  const fetchAndSpeak = async () => {
    setLoading(true);
    try {
      const res = await getPageText(bookId, currentPage);
      const text = res.data.data.text;
      setPageText(text);
      if (text.trim()) {
        speak(text, { voiceURI: selectedVoice, speed, language });
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  // Stop when panel closes or page changes
  useEffect(() => {
    if (!isOpen) {
      stop();
    }
  }, [isOpen, stop]);

  useEffect(() => {
    stop();
    setPageText('');
  }, [currentPage, stop]);

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-800/95 backdrop-blur-sm border border-gray-700 rounded-2xl shadow-2xl z-20 p-3 w-[90vw] max-w-md">
      {/* Controls row */}
      <div className="flex items-center gap-3">
        {/* Play/Pause/Stop */}
        <div className="flex items-center gap-1">
          {!speaking ? (
            <button
              onClick={fetchAndSpeak}
              disabled={loading}
              className="p-2.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Read page aloud"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <FiPlay className="text-lg ml-0.5" />
              )}
            </button>
          ) : (
            <>
              <button
                onClick={paused ? resume : pause}
                className="p-2.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label={paused ? 'Resume' : 'Pause'}
              >
                {paused ? <FiPlay className="text-lg ml-0.5" /> : <FiPause className="text-lg" />}
              </button>
              <button
                onClick={stop}
                className="p-2 text-gray-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Stop"
              >
                <FiSquare className="text-sm" />
              </button>
            </>
          )}
        </div>

        {/* Progress indicator */}
        <div className="flex-1 min-w-0">
          {speaking && sentences.length > 0 ? (
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="flex-1 h-1 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-all duration-300"
                    style={{ width: `${((currentSentenceIndex + 1) / sentences.length) * 100}%` }}
                  />
                </div>
                <span className="text-gray-400 text-[10px] shrink-0">
                  {currentSentenceIndex + 1}/{sentences.length}
                </span>
              </div>
              <p className="text-gray-300 text-xs line-clamp-1">
                {sentences[currentSentenceIndex] || ''}
              </p>
            </div>
          ) : (
            <p className="text-gray-500 text-xs">
              {loading ? 'Extracting text...' : 'Press play to read page aloud'}
            </p>
          )}
        </div>

        {/* Voice selector toggle */}
        <button
          onClick={() => setShowVoiceMenu(!showVoiceMenu)}
          className="flex items-center gap-1 px-2 py-1 text-gray-400 hover:text-white text-xs bg-gray-700 rounded-lg"
          aria-label="Select voice"
        >
          <FiVolume2 className="text-xs" />
          <FiChevronDown className={`text-xs transition-transform ${showVoiceMenu ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Voice menu */}
      {showVoiceMenu && (
        <div className="mt-3 border-t border-gray-700 pt-3 space-y-3">
          {/* Speed control */}
          <div>
            <label className="text-gray-400 text-[10px] uppercase tracking-wide">
              Speed: {speed}x
            </label>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={speed}
              onChange={(e) => updatePref('ttsSpeed', parseFloat(e.target.value))}
              className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 mt-1"
            />
          </div>

          {/* Voice list */}
          <div>
            <label className="text-gray-400 text-[10px] uppercase tracking-wide mb-1 block">
              Voice: {voiceName}
            </label>
            <div className="max-h-32 overflow-y-auto space-y-0.5">
              {voices.slice(0, 30).map((v) => (
                <button
                  key={v.voiceURI}
                  onClick={() => {
                    updatePref('ttsVoice', v.voiceURI);
                    updatePref('ttsLanguage', v.lang);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded text-xs truncate ${
                    selectedVoice === v.voiceURI
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {v.name} <span className="text-gray-500">({v.lang})</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TtsControls;
