import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const BASE_URL = API_URL.replace('/api', '');

const FALLBACK_BOOKS = [
  {
    cover: 'from-violet-600 via-indigo-600 to-blue-700',
    spine: 'from-violet-900 to-indigo-900',
    title: 'Physics',
    subtitle: 'Vol. II',
  },
  {
    cover: 'from-fuchsia-600 via-purple-600 to-indigo-700',
    spine: 'from-purple-900 to-fuchsia-900',
    title: 'Maths',
    subtitle: 'Calculus',
  },
  {
    cover: 'from-cyan-500 via-blue-600 to-indigo-700',
    spine: 'from-blue-900 to-cyan-900',
    title: 'Chemistry',
    subtitle: 'Organic',
  },
];

const BOOK_POSES = [
  { z: 40, x: -20, rotateY: -22 },
  { z: 10, x: 10, rotateY: -12 },
  { z: -20, x: 40, rotateY: -4 },
];

const COVER_GRADIENTS = [
  {
    cover: 'from-violet-600 via-indigo-600 to-blue-700',
    spine: 'from-violet-900 to-indigo-900',
  },
  {
    cover: 'from-fuchsia-600 via-purple-600 to-indigo-700',
    spine: 'from-purple-900 to-fuchsia-900',
  },
  {
    cover: 'from-cyan-500 via-blue-600 to-indigo-700',
    spine: 'from-blue-900 to-cyan-900',
  },
  {
    cover: 'from-amber-500 via-orange-600 to-rose-700',
    spine: 'from-orange-900 to-rose-900',
  },
  {
    cover: 'from-emerald-500 via-teal-600 to-cyan-700',
    spine: 'from-emerald-900 to-teal-900',
  },
];

const CHIPS = [
  { label: 'AI Quiz', className: 'top-2 -left-1 sm:-left-6', delay: '0s', icon: '⚡' },
  { label: 'Flashcards', className: 'top-[38%] -right-1 sm:-right-8', delay: '1.2s', icon: '🃏' },
  { label: 'Notes synced', className: 'bottom-10 left-2 sm:-left-4', delay: '2.4s', icon: '📝' },
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const normalizeBooks = (books = []) => {
  const validBooks = books.filter((book) => book?.title).slice(0, 12);

  if (validBooks.length === 0) return FALLBACK_BOOKS;

  return validBooks.map((book, index) => {
    const style = COVER_GRADIENTS[index % COVER_GRADIENTS.length];
    return {
      id: book._id || book.id || null,
      cover: style.cover,
      spine: style.spine,
      title: book.title,
      subtitle: book.author || book.category?.name || 'Study book',
      coverImage: book.coverImage ? `${BASE_URL}/uploads/${book.coverImage}` : null,
    };
  });
};

const seededShuffle = (items) => {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = (i * 7 + 3) % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
};

function Book3D({
  book,
  slotIndex,
  isHovered,
  isFocused,
  isDimmed,
  onHover,
  onLeave,
  onFocus,
}) {
  const tiltRef = useRef(null);
  const coverRef = useRef(null);

  const handleMove = useCallback((event) => {
    const node = tiltRef.current;
    const cover = coverRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    const rotateX = clamp(y * -18, -18, 18);
    const rotateY = clamp(x * 22, -22, 22);

    node.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(6px)`;
    if (cover) {
      cover.style.transform = `translateZ(12px) scale(1.06) translateX(${x * -8}px) translateY(${y * -6}px)`;
    }
  }, []);

  const handleLeave = useCallback(() => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = 'rotateX(0deg) rotateY(0deg) translateZ(0)';
    }
    if (coverRef.current) {
      coverRef.current.style.transform = 'translateZ(12px)';
    }
    onLeave();
  }, [onLeave]);

  const pose = isFocused
    ? { x: 0, z: 58, rotateY: -6 }
    : { x: book.x, z: book.z, rotateY: book.rotateY };

  return (
    <div
      className={`book-3d-item preserve-3d ${isHovered ? 'is-hovered' : ''} ${isFocused ? 'is-focused' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
      style={{
        '--book-x': `${pose.x}px`,
        '--book-z': `${pose.z}px`,
        '--book-rotate-y': `${pose.rotateY}deg`,
        '--book-slot': slotIndex,
      }}
      onMouseEnter={() => onHover(slotIndex)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={() => onFocus(slotIndex)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onFocus(slotIndex);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${book.title}${isFocused ? ', focused — press again to open' : ', click to focus'}`}
    >
      <div ref={tiltRef} className="book-3d-tilt preserve-3d">
        <div className="book-3d preserve-3d">
          <div className="book-3d-pages book-3d-face" aria-hidden="true" />
          <div className="book-3d-pages-edge book-3d-face" aria-hidden="true" />
          <div className="book-3d-top book-3d-face" aria-hidden="true" />
          <div
            className={`book-3d-spine book-3d-face bg-gradient-to-b ${book.spine}`}
            aria-hidden="true"
          />
          <div
            ref={coverRef}
            className={`book-3d-cover book-3d-face bg-gradient-to-br ${book.cover}`}
          >
            {book.coverImage ? (
              <img
                src={book.coverImage}
                alt=""
                className="book-3d-cover-image"
                loading="lazy"
                draggable={false}
              />
            ) : null}
            <div className="book-3d-cover-shade" aria-hidden="true" />
            <div className="book-3d-cover-shine" aria-hidden="true" />
            <div className="book-3d-cover-gloss" aria-hidden="true" />
            <div className="book-3d-cover-content">
              <div className="w-7 h-0.5 bg-white/35 rounded-full" />
              <div>
                <p className="text-white font-extrabold text-base leading-tight line-clamp-3 drop-shadow-lg">
                  {book.title}
                </p>
                <p className="text-white/70 text-[11px] mt-0.5 line-clamp-1">{book.subtitle}</p>
              </div>
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-yellow-300 shadow-[0_0_6px_rgba(253,224,71,0.8)]" />
                <div className="w-1.5 h-1.5 rounded-full bg-white/35" />
                <div className="w-1.5 h-1.5 rounded-full bg-white/35" />
              </div>
            </div>
          </div>
          <div className="book-3d-shadow book-3d-face" aria-hidden="true" />
        </div>
      </div>
      {isFocused ? <div className="book-3d-focus-ring" aria-hidden="true" /> : null}
    </div>
  );
}

export default function BookStack3D({ books = [] }) {
  const navigate = useNavigate();
  const bookPool = useMemo(() => seededShuffle(normalizeBooks(books)), [books]);
  const [stackIndex, setStackIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [stageTilt, setStageTilt] = useState({ rotateX: 8, rotateY: -18 });
  const stageRef = useRef(null);
  const pauseAutoRef = useRef(false);
  const focusedIndexRef = useRef(null);

  useEffect(() => {
    focusedIndexRef.current = focusedIndex;
  }, [focusedIndex]);

  useEffect(() => {
    if (bookPool.length <= 3) return undefined;

    const intervalId = window.setInterval(() => {
      if (pauseAutoRef.current || focusedIndexRef.current !== null) return;
      setStackIndex((current) => (current + 1) % bookPool.length);
    }, 3400);

    return () => window.clearInterval(intervalId);
  }, [bookPool.length]);

  useEffect(() => {
    setFocusedIndex(null);
    setHoveredIndex(null);
  }, [stackIndex]);

  const handleStageMove = useCallback((event) => {
    const node = stageRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;

    setStageTilt({
      rotateX: clamp(8 + y * 14, -2, 18),
      rotateY: clamp(-18 + x * 22, -36, 0),
    });
  }, []);

  const handleStageLeave = useCallback(() => {
    setStageTilt({ rotateX: 8, rotateY: -18 });
    pauseAutoRef.current = false;
  }, []);

  const handleStageEnter = useCallback(() => {
    pauseAutoRef.current = true;
  }, []);

  const handleFocus = useCallback((index) => {
    setFocusedIndex((current) => {
      if (current === index) {
        const book = bookPool[(stackIndex + index) % bookPool.length];
        if (book?.id) navigate(`/books/${book.id}`);
        return null;
      }
      return index;
    });
  }, [bookPool, navigate, stackIndex]);

  const visibleBooks = BOOK_POSES.map((pose, index) => {
    const book = bookPool[(stackIndex + index) % bookPool.length];
    return { ...book, ...pose };
  });

  const activeBook = focusedIndex !== null ? visibleBooks[focusedIndex] : visibleBooks[0];

  return (
    <div className="relative w-full max-w-[420px] mx-auto h-[340px] sm:h-[400px] perspective-scene">
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-64 h-20 bg-indigo-400/35 blur-3xl rounded-full animate-pulse-glow pointer-events-none" />

      {CHIPS.map((chip) => (
        <div
          key={chip.label}
          className={`absolute ${chip.className} float-chip glass-panel-dark rounded-xl px-3 py-2 text-xs font-semibold text-white/90 flex items-center gap-2 shadow-2xl z-30 pointer-events-none`}
          style={{ animationDelay: chip.delay }}
          aria-hidden="true"
        >
          <span>{chip.icon}</span>
          {chip.label}
        </div>
      ))}

      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={stageRef}
          className="relative preserve-3d book-stage book-stage-interactive scale-[0.82] sm:scale-100"
          style={{
            width: 240,
            height: 220,
            '--stage-rotate-x': `${stageTilt.rotateX}deg`,
            '--stage-rotate-y': `${stageTilt.rotateY}deg`,
          }}
          onMouseEnter={handleStageEnter}
          onMouseMove={handleStageMove}
          onMouseLeave={handleStageLeave}
          onTouchStart={handleStageEnter}
          onTouchEnd={handleStageLeave}
        >
          <div className="book-stage-floor" aria-hidden="true" />

          <div key={stackIndex} className="absolute inset-0 preserve-3d book-slide-set">
            {visibleBooks.map((book, index) => (
              <Book3D
                key={`${book.title}-${book.z}-${index}`}
                book={book}
                slotIndex={index}
                isHovered={hoveredIndex === index}
                isFocused={focusedIndex === index}
                isDimmed={focusedIndex !== null && focusedIndex !== index}
                onHover={setHoveredIndex}
                onLeave={() => setHoveredIndex(null)}
                onFocus={handleFocus}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        className="hidden sm:block absolute bottom-4 right-2 w-48 glass-panel-dark rounded-xl p-3 float-chip shadow-2xl z-20 pointer-events-none"
        style={{ animationDelay: '0.6s' }}
        aria-hidden="true"
      >
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[10px] text-white/55 font-medium uppercase tracking-wide">Smart Reader</span>
        </div>
        <div className="space-y-1.5 mb-2">
          <div className="h-1.5 bg-white/20 rounded-full w-full" />
          <div className="h-1.5 bg-white/12 rounded-full w-4/5" />
          <div className="h-1.5 bg-indigo-400/70 rounded-full w-3/5" />
        </div>
        <p className="text-[10px] text-indigo-300 font-semibold">
          {activeBook?.title ? `${activeBook.title} → AI summary` : 'Ask AI → instant summary'}
        </p>
      </div>
    </div>
  );
}
