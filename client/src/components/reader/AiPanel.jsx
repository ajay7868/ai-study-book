import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { askQuestion, summarizePage, generateQuiz, submitQuizAnswers, generateFlashcards, translatePage, getAIUsage } from '../../api/aiApi';
import { getPageDoubts, askDoubt, upvoteDoubt } from '../../api/doubtApi';
import useFocusTrap from '../../hooks/useFocusTrap';
import {
  FiX, FiSend, FiFileText, FiHelpCircle, FiList, FiRotateCw,
  FiGlobe, FiVolume2, FiVolumeX, FiMessageCircle, FiThumbsUp,
  FiZap, FiLock, FiArrowRight, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';

const AiPanel = ({ bookId, currentPage, isOpen, onClose }) => {
  const focusTrapRef = useFocusTrap(isOpen);
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    { role: 'ai', type: 'text', content: 'Hi! I\'m PathShala Chat, your personal AI study assistant. Ask me anything about this book, or use the quick actions below.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Quota state
  const [quota, setQuota] = useState(null);
  const [showUpgrade, setShowUpgrade] = useState(null); // null or { reason, feature }
  const [showPointsAnimation, setShowPointsAnimation] = useState(null);
  const [targetLang, setTargetLang] = useState('Hindi');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch quota on open
  useEffect(() => {
    if (isOpen) {
      getAIUsage().then((res) => setQuota(res.data.data)).catch(() => { });
    }
  }, [isOpen]);

  const addMessage = (role, content, type = 'text', extra = {}) => {
    setMessages((prev) => [...prev, { role, content, type, ...extra }]);
  };

  // Update quota from API response
  const updateQuota = (responseData) => {
    if (responseData?.quota) {
      setQuota((prev) => prev ? {
        ...prev,
        daily: {
          ...prev.daily,
          used: responseData.quota.used,
          remaining: responseData.quota.remaining,
        },
      } : prev);
    }
  };

  // Handle AI errors — show upgrade prompt for 403/429
  const handleAiError = (err, feature) => {
    const status = err.response?.status;
    const message = err.response?.data?.message || 'Something went wrong.';

    if (status === 403) {
      setShowUpgrade({ reason: 'feature', feature, message });
      addMessage('ai', `${feature} requires a subscription to access.`);
    } else if (status === 429) {
      setShowUpgrade({ reason: 'quota', feature, message });
      addMessage('ai', 'You\'ve used all your AI requests for today.');
    } else {
      addMessage('ai', message);
    }
  };

  const handleAsk = async () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput('');
    setShowUpgrade(null);
    addMessage('user', question);
    setLoading(true);

    try {
      const res = await askQuestion(bookId, currentPage, question);
      addMessage('ai', res.data.data.answer);
      updateQuota(res.data.data);
    } catch (err) {
      handleAiError(err, 'Ask AI');
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    setLoading(true);
    setShowUpgrade(null);
    addMessage('user', `Summarize page ${currentPage}`);
    try {
      const res = await summarizePage(bookId, currentPage);
      addMessage('ai', res.data.data.summary);
      updateQuota(res.data.data);
    } catch (err) {
      handleAiError(err, 'Summarize');
    } finally {
      setLoading(false);
    }
  };

  const handleQuiz = async () => {
    setLoading(true);
    setShowUpgrade(null);
    addMessage('user', `Generate quiz from page ${currentPage}`);
    try {
      const res = await generateQuiz(bookId, currentPage, 5);
      const questions = res.data.data.questions;
      const qSessionId = res.data.data.quizSessionId || null;
      updateQuota(res.data.data);
      if (questions && questions.length > 0 && questions[0].question !== 'Quiz generation failed. Try again.') {
        addMessage('ai', 'Quiz ready! Answer the questions below.', 'quiz', {
          quizData: questions,
          quizSessionId: qSessionId,
          quizAnswers: {},
          quizResult: null
        });
      } else {
        addMessage('ai', 'Could not generate quiz from this page. Try a different page with more text content.');
      }
    } catch (err) {
      handleAiError(err, 'Quiz');
    } finally {
      setLoading(false);
    }
  };

  const handleFlashcards = async () => {
    setLoading(true);
    setShowUpgrade(null);
    addMessage('user', `Generate flashcards from page ${currentPage}`);
    try {
      const res = await generateFlashcards(bookId, currentPage, 5);
      const cards = res.data.data.flashcards;
      updateQuota(res.data.data);
      if (cards && cards.length > 0 && cards[0].front !== 'Flashcard generation failed') {
        addMessage('ai', `${cards.length} flashcards ready! Tap to flip.`, 'flashcards', {
          flashcardData: cards,
          flashcardIndex: 0,
          flashcardFlipped: false
        });
      } else {
        addMessage('ai', 'Could not generate flashcards. Try a different page.');
      }
    } catch (err) {
      handleAiError(err, 'Flashcards');
    } finally {
      setLoading(false);
    }
  };

  const handleTranslate = async (lang = 'Hindi') => {
    setLoading(true);
    setShowUpgrade(null);
    addMessage('user', `Translate page ${currentPage} to ${lang}`);
    try {
      const res = await translatePage(bookId, currentPage, lang);
      addMessage('ai', res.data.data.translated);
      updateQuota(res.data.data);
    } catch (err) {
      handleAiError(err, 'Translate');
    } finally {
      setLoading(false);
    }
  };

  // Voice
  const [speaking, setSpeaking] = useState(false);
  const handleVoice = () => {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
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
  const _handleAskDoubt = async () => {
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
      handleAiError(err, 'Doubt');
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

  const selectQuizAnswer = async (msgIdx, qIdx, aIdx) => {
    const msg = messages[msgIdx];
    if (!msg || msg.type !== 'quiz' || msg.quizResult || msg.quizAnswers[qIdx] !== undefined) return;

    const newAnswers = { ...msg.quizAnswers, [qIdx]: aIdx };
    
    // Update local message answers
    setMessages((prev) => {
      const updated = [...prev];
      updated[msgIdx] = { ...updated[msgIdx], quizAnswers: newAnswers };
      return updated;
    });

    // Check if fully completed
    if (Object.keys(newAnswers).length === msg.quizData.length) {
      try {
        const res = await submitQuizAnswers(msg.quizSessionId, newAnswers);
        const result = res.data.data;
        
        setMessages((prev) => {
          const updated = [...prev];
          updated[msgIdx] = { ...updated[msgIdx], quizResult: result };
          return updated;
        });

        const { correctCount, totalQuestions, pointsAwarded, alreadySubmitted } = result;
        if (!alreadySubmitted) {
          addMessage('ai', `Quiz submitted! You got ${correctCount}/${totalQuestions} correct and earned ${pointsAwarded} points.`);
          if (pointsAwarded > 0) {
            setShowPointsAnimation(pointsAwarded);
            setTimeout(() => setShowPointsAnimation(null), 2500);
          }
        }
      } catch (err) {
        addMessage('ai', 'Quiz scored locally, but points could not be recorded. Please try another quiz.');
      }
    }
  };

  const handleFlashcardFlip = (msgIdx) => {
    setMessages((prev) => {
      const updated = [...prev];
      if (updated[msgIdx]) {
        updated[msgIdx] = {
          ...updated[msgIdx],
          flashcardFlipped: !updated[msgIdx].flashcardFlipped
        };
      }
      return updated;
    });
  };

  const handleFlashcardNav = (msgIdx, direction) => {
    setMessages((prev) => {
      const updated = [...prev];
      const msg = updated[msgIdx];
      if (msg && msg.flashcardData) {
        const len = msg.flashcardData.length;
        const newIndex = direction === 'next'
          ? (msg.flashcardIndex + 1) % len
          : (msg.flashcardIndex - 1 + len) % len;
        updated[msgIdx] = {
          ...msg,
          flashcardIndex: newIndex,
          flashcardFlipped: false
        };
      }
      return updated;
    });
  };

  // Check if a feature is locked for this user's tier
  const isLocked = (feature) => {
    if (!quota?.features) return false;
    return !quota.features.includes(feature);
  };

  if (!isOpen) return null;

  return (
    <div
      ref={focusTrapRef}
      role="complementary"
      aria-label="PathShala Chat Study Assistant"
      className="fixed right-0 top-0 bottom-0 w-full sm:w-96 bg-gray-900 border-l border-gray-700 z-50 flex flex-col shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* Floating XP points animation overlay */}
      {showPointsAnimation && (
        <div className="absolute top-[40%] left-1/2 -translate-x-1/2 z-50 pointer-events-none select-none bg-slate-900/95 backdrop-blur-md px-6 py-4 rounded-2xl border border-indigo-400/40 shadow-[0_0_35px_rgba(99,102,241,0.5)] flex flex-col items-center gap-1 animate-float-up-fade">
          <span className="text-2xl font-extrabold text-yellow-400 drop-shadow-[0_2px_8px_rgba(250,204,21,0.6)]">
            +{showPointsAnimation} XP
          </span>
          <span className="text-white text-[9px] font-bold uppercase tracking-wider">Points Awarded</span>
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700 bg-gradient-to-r from-indigo-600 to-purple-600">
        <div>
          <h3 className="text-white font-semibold text-sm">PathShala Chat</h3>
          <p className="text-indigo-200/80 text-[10px] font-medium tracking-wide">Your Personal Study Guide</p>
        </div>
        <button onClick={onClose} className="text-white/70 hover:text-white p-1" aria-label="Close Chat assistant">
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Quota bar */}
      {quota && (
        <div className="px-4 py-2 border-b border-gray-800 bg-gray-900/50">
          <div className="flex items-center justify-between text-[10px] mb-1">
            <span className="text-gray-400 flex items-center gap-1">
              <FiZap className="text-amber-400" />
              {quota.daily.used}/{quota.daily.limit} requests today
            </span>
            <span className={`font-medium capitalize px-1.5 py-0.5 rounded text-[9px] ${quota.tier === 'free' ? 'bg-gray-800 text-gray-400' :
              quota.tier === 'subscribed' ? 'bg-indigo-900/50 text-indigo-300' :
                'bg-amber-900/50 text-amber-300'
              }`}>
              {quota.tier}
            </span>
          </div>
          <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${quota.daily.remaining <= 2 ? 'bg-red-500' :
                quota.daily.remaining <= 5 ? 'bg-amber-500' :
                  'bg-indigo-500'
                }`}
              style={{ width: `${Math.min(100, (quota.daily.used / quota.daily.limit) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-3 gap-1.5 p-3 border-b border-gray-700/60 bg-gray-900/40 shrink-0">
        <button onClick={handleSummarize} disabled={loading}
          className="flex flex-col items-center justify-center p-2 bg-gray-800/60 hover:bg-gray-800 border border-gray-700/50 text-gray-300 text-[10px] font-medium rounded-xl disabled:opacity-50 gap-1.5 transition-colors">
          <FiFileText className="text-sm text-indigo-400" /> Summarize
        </button>
        <button onClick={handleQuiz} disabled={loading}
          className={`flex flex-col items-center justify-center p-2 border text-[10px] font-medium rounded-xl disabled:opacity-50 gap-1.5 transition-colors ${isLocked('quiz')
            ? 'bg-gray-850/30 border-gray-800/50 text-gray-500'
            : 'bg-gray-800/60 hover:bg-gray-800 border-gray-700/50 text-gray-300'
            }`}>
          {isLocked('quiz') ? <FiLock className="text-xs text-slate-500" /> : <FiHelpCircle className="text-sm text-purple-400" />} Quiz Me
        </button>
        <button onClick={handleFlashcards} disabled={loading}
          className={`flex flex-col items-center justify-center p-2 border text-[10px] font-medium rounded-xl disabled:opacity-50 gap-1.5 transition-colors ${isLocked('flashcards')
            ? 'bg-gray-850/30 border-gray-800/50 text-gray-500'
            : 'bg-gray-800/60 hover:bg-gray-800 border-gray-700/50 text-gray-300'
            }`}>
          {isLocked('flashcards') ? <FiLock className="text-xs text-slate-500" /> : <FiList className="text-sm text-pink-400" />} Flashcards
        </button>
        <div className={`flex flex-col items-center justify-center p-1.5 border rounded-xl relative ${isLocked('translate') ? 'bg-gray-850/30 border-gray-800/50 text-gray-500' : 'bg-gray-800/60 hover:bg-gray-800 border-gray-700/50 text-gray-300'
          }`}>
          {isLocked('translate') ? (
            <>
              <FiLock className="text-xs text-slate-500 mb-1" />
              <span className="text-[10px] font-medium text-slate-500">Translate</span>
            </>
          ) : (
            <>
              <FiGlobe className="text-sm text-emerald-400 mb-0.5" />
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="bg-transparent text-gray-300 text-[10px] font-medium text-center focus:outline-none cursor-pointer w-full text-ellipsis overflow-hidden"
              >
                <option value="Hindi" className="bg-gray-900 text-white">Hindi</option>
                <option value="Marathi" className="bg-gray-900 text-white">Marathi</option>
                <option value="Gujarati" className="bg-gray-900 text-white">Gujarati</option>
                <option value="Bengali" className="bg-gray-900 text-white">Bengali</option>
                <option value="Tamil" className="bg-gray-900 text-white">Tamil</option>
                <option value="Telugu" className="bg-gray-900 text-white">Telugu</option>
                <option value="Kannada" className="bg-gray-900 text-white">Kannada</option>
                <option value="Spanish" className="bg-gray-900 text-white">Spanish</option>
                <option value="French" className="bg-gray-900 text-white">French</option>
              </select>
              <button
                onClick={() => handleTranslate(targetLang)}
                disabled={loading}
                className="mt-0.5 text-[8px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold px-1.5 py-0.5 rounded uppercase tracking-wider"
              >
                Go
              </button>
            </>
          )}
        </div>
        <button onClick={handleVoice}
          className={`flex flex-col items-center justify-center p-2 border border-gray-700/50 text-[10px] font-medium rounded-xl gap-1.5 transition-colors ${speaking ? 'bg-red-955/40 text-red-300 border-red-900/50' : 'bg-gray-800/60 hover:bg-gray-800 text-gray-300'
            }`}>
          {speaking ? <FiVolumeX className="text-sm text-red-400 animate-pulse" /> : <FiVolume2 className="text-sm text-cyan-400" />}
          {speaking ? 'Stop' : 'Read Aloud'}
        </button>
        <button onClick={handleShowDoubts}
          className={`flex flex-col items-center justify-center p-2 border border-gray-700/50 text-[10px] font-medium rounded-xl gap-1.5 transition-colors ${showDoubts ? 'bg-amber-955/40 text-amber-300 border-amber-900/50' : 'bg-gray-800/60 hover:bg-gray-800 text-gray-300'
            }`}>
          <FiMessageCircle className="text-sm text-amber-400" /> Doubts ({doubts.length})
        </button>
      </div>

      {/* Upgrade Prompt */}
      {showUpgrade && (
        <div className="mx-3 mt-3 p-3 rounded-xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/80 to-purple-950/80">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/20 shrink-0">
              {showUpgrade.reason === 'quota' ? (
                <FiZap className="text-amber-400" />
              ) : (
                <FiLock className="text-indigo-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold">
                {showUpgrade.reason === 'quota' ? 'Daily limit reached' : `${showUpgrade.feature} is a Pro feature`}
              </p>
              <p className="text-indigo-200/60 text-[11px] mt-0.5">
                {showUpgrade.reason === 'quota'
                  ? 'Subscribe to get 50 AI requests/day + Quiz, Flashcards & Hindi translation.'
                  : 'Upgrade to unlock Quiz Me, Flashcards, Hindi Translation and 5x more daily AI requests.'}
              </p>
              <button
                onClick={() => { onClose(); navigate('/pricing'); }}
                className="mt-2 flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg transition-colors"
              >
                View Plans <FiArrowRight className="text-[10px]" />
              </button>
            </div>
            <button onClick={() => setShowUpgrade(null)} className="text-gray-500 hover:text-gray-300 shrink-0">
              <FiX className="text-sm" />
            </button>
          </div>
        </div>
      )}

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
          <div key={i} className="space-y-2">
            <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed ${msg.role === 'user'
                ? 'bg-indigo-600 text-white rounded-br-none'
                : 'bg-gray-800 text-gray-200 rounded-bl-none'
                }`}>
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>
            </div>

            {/* Quiz UI inline */}
            {msg.type === 'quiz' && msg.quizData && (
              <div className="space-y-3 mt-2 pl-2 border-l-2 border-indigo-500/50">
                {msg.quizData.map((q, qIdx) => {
                  const selected = msg.quizAnswers[qIdx];
                  const answered = selected !== undefined;
                  return (
                    <div key={qIdx} className="bg-gray-800/80 rounded-xl p-3">
                      <p className="text-gray-200 text-xs font-medium mb-2">Q{qIdx + 1}. {q.question}</p>
                      <div className="space-y-1.5">
                        {q.options?.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctAnswer;
                          const isSelected = selected === optIdx;
                          return (
                            <button
                              key={optIdx}
                              onClick={() => selectQuizAnswer(i, qIdx, optIdx)}
                              disabled={answered}
                              className={`w-full text-left px-3 py-1.5 rounded-lg text-[11px] transition-colors ${answered
                                ? isCorrect
                                  ? 'bg-green-900/40 text-green-300 border border-green-800'
                                  : isSelected
                                    ? 'bg-red-900/40 text-red-300 border border-red-800'
                                    : 'bg-gray-750/50 text-gray-500'
                                : isSelected
                                  ? 'bg-indigo-700 text-white'
                                  : 'bg-gray-700 text-gray-300 hover:bg-gray-650'
                                }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && q.explanation && (
                        <p className="text-[10px] text-gray-400 mt-2 italic leading-relaxed">{q.explanation}</p>
                      )}
                    </div>
                  );
                })}
                {msg.quizResult && (
                  <div className="bg-indigo-950/50 border border-indigo-800 rounded-lg px-3 py-2 text-[11px] text-indigo-300">
                    Score: {msg.quizResult.correctCount}/{msg.quizResult.totalQuestions} | Points earned: {msg.quizResult.pointsAwarded}
                  </div>
                )}
              </div>
            )}

            {/* Flashcard UI inline */}
            {msg.type === 'flashcards' && msg.flashcardData && (
              <div className="bg-gray-800/90 rounded-xl p-3 mt-2 pl-2 border-l-2 border-pink-500/50 space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleFlashcardNav(i, 'prev')}
                    className="text-gray-400 hover:text-white p-1 flex items-center gap-1 text-[10px] disabled:opacity-30 font-semibold"
                    disabled={msg.flashcardData.length <= 1}
                  >
                    <FiChevronLeft /> Prev
                  </button>
                  <span className="text-gray-400 text-[10px] font-bold">{msg.flashcardIndex + 1} / {msg.flashcardData.length}</span>
                  <button
                    type="button"
                    onClick={() => handleFlashcardNav(i, 'next')}
                    className="text-gray-400 hover:text-white p-1 flex items-center gap-1 text-[10px] disabled:opacity-30 font-semibold"
                    disabled={msg.flashcardData.length <= 1}
                  >
                    Next <FiChevronRight />
                  </button>
                </div>
                <button
                  onClick={() => handleFlashcardFlip(i)}
                  className="w-full min-h-[90px] bg-gray-700/60 rounded-lg p-3 text-center cursor-pointer hover:bg-gray-750 transition-colors"
                >
                  <p className="text-[9px] text-gray-400 mb-1">{msg.flashcardFlipped ? 'Answer' : 'Question'}</p>
                  <p className="text-gray-200 text-xs font-medium leading-relaxed">
                    {msg.flashcardFlipped ? msg.flashcardData[msg.flashcardIndex].back : msg.flashcardData[msg.flashcardIndex].front}
                  </p>
                </button>
                <p className="text-center text-gray-500 text-[9px]">Tap card to flip</p>
              </div>
            )}
          </div>
        ))}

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
