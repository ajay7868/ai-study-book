import { useState, useRef, useEffect } from 'react';
import { askQuestion, summarizePage, generateQuiz, generateFlashcards, translatePage } from '../../api/aiApi';
import { getPageDoubts, askDoubt, upvoteDoubt } from '../../api/doubtApi';
import useFocusTrap from '../../hooks/useFocusTrap';
import toast from 'react-hot-toast';
import {
  FiX, FiSend, FiFileText, FiHelpCircle, FiList, FiRotateCw,
  FiGlobe, FiVolume2, FiVolumeX, FiMessageCircle, FiThumbsUp,
} from 'react-icons/fi';

const AiPanel = ({ bookId, currentPage, isOpen, onClose }) => {
  const focusTrapRef = useFocusTrap(isOpen);
  const [messages, setMessages] = useState([
    { role: 'ai', content: 'Hi! I\'m your AI study assistant. Ask me anything about this book, or use the quick actions below.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [quizData, setQuizData] = useState(null);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [flashcardData, setFlashcardData] = useState(null);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addMessage = (role, content) => {
    setMessages((prev) => [...prev, { role, content }]);
  };

  const handleAsk = async () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput('');
    addMessage('user', question);
    setLoading(true);

    try {
      const res = await askQuestion(bookId, currentPage, question);
      addMessage('ai', res.data.data.answer);
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Failed to get answer. Check if GEMINI_API_KEY is configured.');
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    setLoading(true);
    addMessage('user', `Summarize page ${currentPage}`);
    try {
      const res = await summarizePage(bookId, currentPage);
      addMessage('ai', res.data.data.summary);
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Failed to generate summary.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuiz = async () => {
    setLoading(true);
    setQuizData(null);
    setQuizAnswers({});
    addMessage('user', `Generate quiz from page ${currentPage}`);
    try {
      const res = await generateQuiz(bookId, currentPage, 5);
      const questions = res.data.data.questions;
      if (questions && questions.length > 0 && questions[0].question !== 'Quiz generation failed. Try again.') {
        setQuizData(questions);
        addMessage('ai', 'Quiz ready! Answer the questions below.');
      } else {
        addMessage('ai', 'Could not generate quiz from this page. Try a different page with more text content.');
      }
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Failed to generate quiz.');
    } finally {
      setLoading(false);
    }
  };

  const handleFlashcards = async () => {
    setLoading(true);
    setFlashcardData(null);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
    addMessage('user', `Generate flashcards from page ${currentPage}`);
    try {
      const res = await generateFlashcards(bookId, currentPage, 5);
      const cards = res.data.data.flashcards;
      if (cards && cards.length > 0 && cards[0].front !== 'Flashcard generation failed') {
        setFlashcardData(cards);
        addMessage('ai', `${cards.length} flashcards ready! Tap to flip.`);
      } else {
        addMessage('ai', 'Could not generate flashcards. Try a different page.');
      }
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Failed to generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  // Hindi translation
  const handleTranslate = async () => {
    setLoading(true);
    addMessage('user', `Translate page ${currentPage} to Hindi`);
    try {
      const res = await translatePage(bookId, currentPage);
      addMessage('ai', res.data.data.translated);
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  // Voice - Text to Speech
  const [speaking, setSpeaking] = useState(false);
  const handleVoice = () => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    // Read the last AI message
    const lastAi = [...messages].reverse().find((m) => m.role === 'ai');
    if (!lastAi) return;
    const utterance = new SpeechSynthesisUtterance(lastAi.content);
    utterance.lang = 'en-IN';
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  // Doubt Board
  const [doubts, setDoubts] = useState([]);
  const [showDoubts, setShowDoubts] = useState(false);
  const fetchDoubts = async () => {
    try {
      const res = await getPageDoubts(bookId, currentPage);
      setDoubts(res.data.data.doubts);
    } catch { /* silent */ }
  };
  const handleShowDoubts = () => {
    setShowDoubts(!showDoubts);
    if (!showDoubts) fetchDoubts();
  };
  const handleAskDoubt = async () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput('');
    addMessage('user', question);
    setLoading(true);
    try {
      const res = await askDoubt(bookId, currentPage, question);
      const { doubt, fromCache } = res.data.data;
      addMessage('ai', doubt.aiAnswer + (fromCache ? '\n\n(Previously answered — from Doubt Board)' : ''));
      fetchDoubts();
    } catch (err) {
      addMessage('ai', err.response?.data?.message || 'Failed to resolve doubt.');
    } finally {
      setLoading(false);
    }
  };
  const handleUpvote = async (id) => {
    try {
      await upvoteDoubt(id);
      fetchDoubts();
    } catch { /* silent */ }
  };

  const selectQuizAnswer = (qIdx, aIdx) => {
    setQuizAnswers((prev) => ({ ...prev, [qIdx]: aIdx }));
  };

  if (!isOpen) return null;

  return (
    <div
      ref={focusTrapRef}
      role="complementary"
      aria-label="AI Study Assistant"
      className="fixed right-0 top-0 bottom-0 w-full sm:w-96 bg-gray-900 border-l border-gray-700 z-50 flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gradient-to-r from-indigo-600 to-purple-600">
        <div>
          <h3 className="text-white font-semibold text-sm">AI Study Assistant</h3>
          <p className="text-white/60 text-xs">Powered by Gemini</p>
        </div>
        <button onClick={onClose} className="text-white/70 hover:text-white p-1" aria-label="Close AI assistant">
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Quick Actions - Row 1 */}
      <div className="flex gap-2 p-3 pb-1 overflow-x-auto">
        <button onClick={handleSummarize} disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 text-gray-300 text-xs rounded-full hover:bg-gray-700 whitespace-nowrap disabled:opacity-50">
          <FiFileText /> Summarize
        </button>
        <button onClick={handleQuiz} disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 text-gray-300 text-xs rounded-full hover:bg-gray-700 whitespace-nowrap disabled:opacity-50">
          <FiHelpCircle /> Quiz Me
        </button>
        <button onClick={handleFlashcards} disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 text-gray-300 text-xs rounded-full hover:bg-gray-700 whitespace-nowrap disabled:opacity-50">
          <FiList /> Flashcards
        </button>
      </div>
      {/* Quick Actions - Row 2 */}
      <div className="flex gap-2 px-3 pb-3 pt-1 border-b border-gray-700 overflow-x-auto">
        <button onClick={handleTranslate} disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-900 text-indigo-300 text-xs rounded-full hover:bg-indigo-800 whitespace-nowrap disabled:opacity-50">
          <FiGlobe /> Hindi
        </button>
        <button onClick={handleVoice}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full whitespace-nowrap ${speaking ? 'bg-red-900 text-red-300' : 'bg-green-900 text-green-300 hover:bg-green-800'}`}>
          {speaking ? <><FiVolumeX /> Stop</> : <><FiVolume2 /> Read Aloud</>}
        </button>
        <button onClick={handleShowDoubts}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full whitespace-nowrap ${showDoubts ? 'bg-amber-900 text-amber-300' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}>
          <FiMessageCircle /> Doubts ({doubts.length})
        </button>
      </div>

      {/* Doubt Board */}
      {showDoubts && (
        <div className="border-b border-gray-700 max-h-60 overflow-y-auto p-3 space-y-2">
          <p className="text-gray-400 text-xs font-medium mb-2">Doubts on Page {currentPage}</p>
          {doubts.length === 0 ? (
            <p className="text-gray-500 text-xs">No doubts yet. Be the first to ask!</p>
          ) : (
            doubts.map((d) => (
              <div key={d._id} className="bg-gray-800 rounded-lg p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-gray-200 text-xs font-medium">{d.question}</p>
                    <p className="text-gray-400 text-xs mt-1 line-clamp-3">{d.aiAnswer}</p>
                    <p className="text-gray-500 text-xs mt-1">— {d.user?.name || 'Student'}</p>
                  </div>
                  <button onClick={() => handleUpvote(d._id)} className="flex items-center gap-1 text-gray-500 hover:text-amber-400 text-xs shrink-0">
                    <FiThumbsUp /> {d.upvotes?.length || 0}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3" role="log" aria-live="polite" aria-label="Conversation messages">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed ${
              msg.role === 'user'
                ? 'bg-indigo-600 text-white rounded-br-none'
                : 'bg-gray-800 text-gray-200 rounded-bl-none'
            }`}>
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}

        {/* Quiz UI */}
        {quizData && (
          <div className="space-y-4">
            {quizData.map((q, qIdx) => (
              <div key={qIdx} className="bg-gray-800 rounded-xl p-3">
                <p className="text-gray-200 text-sm font-medium mb-2">Q{qIdx + 1}. {q.question}</p>
                <div className="space-y-1.5">
                  {q.options?.map((opt, aIdx) => {
                    const selected = quizAnswers[qIdx] === aIdx;
                    const answered = quizAnswers[qIdx] !== undefined;
                    const isCorrect = aIdx === q.correctAnswer;
                    return (
                      <button
                        key={aIdx}
                        onClick={() => selectQuizAnswer(qIdx, aIdx)}
                        disabled={answered}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                          answered
                            ? isCorrect
                              ? 'bg-green-900/50 text-green-300 border border-green-700'
                              : selected
                                ? 'bg-red-900/50 text-red-300 border border-red-700'
                                : 'bg-gray-700/50 text-gray-400'
                            : selected
                              ? 'bg-indigo-700 text-white'
                              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizAnswers[qIdx] !== undefined && q.explanation && (
                  <p className="text-xs text-gray-400 mt-2 italic">{q.explanation}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Flashcard UI */}
        {flashcardData && (
          <div className="bg-gray-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-gray-400 text-xs">{flashcardIndex + 1} / {flashcardData.length}</span>
              <button onClick={() => { setFlashcardFlipped(false); setFlashcardIndex((i) => (i + 1) % flashcardData.length); }}
                className="text-gray-400 hover:text-white p-1">
                <FiRotateCw className="text-sm" />
              </button>
            </div>
            <button
              onClick={() => setFlashcardFlipped(!flashcardFlipped)}
              className="w-full min-h-[120px] bg-gray-700 rounded-lg p-4 text-center cursor-pointer hover:bg-gray-600 transition-colors"
            >
              <p className="text-xs text-gray-400 mb-1">{flashcardFlipped ? 'Answer' : 'Question'}</p>
              <p className="text-gray-200 text-sm">
                {flashcardFlipped ? flashcardData[flashcardIndex].back : flashcardData[flashcardIndex].front}
              </p>
            </button>
            <p className="text-center text-gray-500 text-xs mt-2">Tap to flip</p>
          </div>
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-800 px-4 py-2 rounded-xl rounded-bl-none">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-gray-700">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
            placeholder="Ask about this page..."
            disabled={loading}
            className="flex-1 px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white text-sm placeholder-gray-500 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={handleAsk}
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50"
          >
            <FiSend />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiPanel;
