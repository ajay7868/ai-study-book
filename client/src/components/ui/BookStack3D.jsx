import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const BASE_URL = API_URL.replace('/api', '');

const FALLBACK_BOOKS = [
  {
    cover: 'from-blue-700 via-blue-600 to-blue-900',
    spine: 'from-blue-950 to-blue-800',
    title: 'Physics',
    subtitle: 'Vol. II',
    page: 'Force equals mass times acceleration.',
  },
  {
    cover: 'from-amber-500 via-orange-500 to-orange-700',
    spine: 'from-orange-950 to-amber-800',
    title: 'Maths',
    subtitle: 'Calculus',
    page: 'A derivative is a rate of change.',
  },
  {
    cover: 'from-emerald-600 via-teal-600 to-green-800',
    spine: 'from-emerald-950 to-emerald-800',
    title: 'Chemistry',
    subtitle: 'Organic',
    page: 'Atoms bond to form molecules.',
  },
];

const BOOK_POSES = [
  { z: 48, x: -96, rotateY: -20 },
  { z: 0, x: 16, rotateY: -4 },
  { z: -52, x: 118, rotateY: 8 },
];

const COVER_GRADIENTS = [
  {
    cover: 'from-blue-700 via-blue-600 to-blue-900',
    spine: 'from-blue-950 to-blue-800',
  },
  {
    cover: 'from-amber-500 via-orange-500 to-orange-700',
    spine: 'from-orange-950 to-amber-800',
  },
  {
    cover: 'from-emerald-600 via-teal-600 to-green-800',
    spine: 'from-emerald-950 to-emerald-800',
  },
  {
    cover: 'from-rose-600 via-rose-500 to-red-800',
    spine: 'from-rose-950 to-rose-800',
  },
  {
    cover: 'from-violet-600 via-violet-500 to-indigo-800',
    spine: 'from-violet-950 to-violet-800',
  },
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
      page: book.title,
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
      cover.style.transform = `translateZ(28px) scale(1.05) translateX(${x * -8}px) translateY(${y * -6}px)`;
    }
  }, []);

  const handleLeave = useCallback(() => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = 'rotateX(0deg) rotateY(0deg) translateZ(0)';
    }
    if (coverRef.current) {
      coverRef.current.style.transform = 'translateZ(28px)';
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
          <div className="book-3d-pages book-3d-pages-mid book-3d-face" aria-hidden="true" />
          <div className="book-3d-fore book-3d-face" aria-hidden="true" />
          <div className="book-3d-pages-edge book-3d-face" aria-hidden="true" />
          <div className="book-3d-top book-3d-face" aria-hidden="true" />
          <div className={`book-3d-spine book-3d-face bg-gradient-to-b ${book.spine}`} aria-hidden="true">
            <span className="book-3d-spine-title">{book.title}</span>
          </div>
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
            <div className="book-3d-cover-content book-stack-cover">
              <div className="book-3d-title-plate">
                <p className="book-3d-title">{book.title}</p>
                <p className="book-3d-subtitle">{book.subtitle}</p>
              </div>
            </div>
          </div>
          {slotIndex === 0 ? (
            <div className="book-3d-lit-page book-3d-face" aria-hidden="true">
              <p className="book-3d-page-line">{book.page}</p>
            </div>
          ) : null}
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
  const [stageTilt, setStageTilt] = useState({ rotateX: 16, rotateY: -30 });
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
      rotateX: clamp(16 + y * 12, 6, 26),
      rotateY: clamp(-30 + x * 20, -48, -10),
    });
  }, []);

  const handleStageLeave = useCallback(() => {
    setStageTilt({ rotateX: 16, rotateY: -30 });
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

  return (
    <div className="relative w-full max-w-[440px] lg:max-w-[520px] mx-auto h-[300px] sm:h-[430px] lg:h-[500px] perspective-scene perspective-deep">
      <div className="book-hero-ground" aria-hidden="true" />

      <div className="absolute inset-0 z-10 flex items-center justify-center">
        <div
          ref={stageRef}
          className="relative preserve-3d book-stage book-stage-interactive scale-[0.78] sm:scale-95 lg:scale-110"
          style={{
            width: 280,
            height: 250,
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
    </div>
  );
}
