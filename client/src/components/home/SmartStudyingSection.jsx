import { useCallback, useEffect, useState } from 'react';
import {
  FiCpu, FiHeadphones, FiEdit3, FiTarget, FiUsers, FiZap, FiPlay,
} from 'react-icons/fi';
import { useTilt } from '../../hooks/useTilt';

const FEATURES = [
  {
    id: 'ai',
    icon: FiCpu,
    title: 'AI Study Assistant',
    desc: 'Summaries, quizzes & flashcards from any page.',
    gradient: 'from-violet-500 to-purple-600',
    glow: 'bg-violet-500/25',
    span: 'lg:col-span-2 lg:row-span-2',
    depth: 'translateZ(40px)',
    tilt: 14,
    featured: true,
  },
  {
    id: 'listen',
    icon: FiHeadphones,
    title: 'Listen & Learn',
    desc: 'Text-to-speech with multiple voices.',
    gradient: 'from-emerald-500 to-teal-600',
    glow: 'bg-emerald-500/25',
    span: 'lg:col-span-1',
    depth: 'translateZ(24px)',
    tilt: 10,
  },
  {
    id: 'notes',
    icon: FiEdit3,
    title: 'Highlights & Notes',
    desc: '5 colors, bookmarks — all synced.',
    gradient: 'from-amber-400 to-orange-500',
    glow: 'bg-amber-500/25',
    span: 'lg:col-span-1',
    depth: 'translateZ(16px)',
    tilt: 10,
  },
  {
    id: 'challenges',
    icon: FiTarget,
    title: 'Reading Challenges',
    desc: 'Streaks, goals, and badges.',
    gradient: 'from-rose-500 to-pink-600',
    glow: 'bg-rose-500/25',
    span: 'lg:col-span-1',
    depth: 'translateZ(20px)',
    tilt: 11,
  },
  {
    id: 'social',
    icon: FiUsers,
    title: 'Social Learning',
    desc: 'Follow readers & study groups.',
    gradient: 'from-sky-500 to-blue-600',
    glow: 'bg-sky-500/25',
    span: 'lg:col-span-1',
    depth: 'translateZ(12px)',
    tilt: 9,
  },
  {
    id: 'search',
    icon: FiZap,
    title: 'AI Search',
    desc: 'Search by mood or exam prep.',
    gradient: 'from-indigo-500 to-violet-600',
    glow: 'bg-indigo-500/25',
    span: 'lg:col-span-1',
    depth: 'translateZ(28px)',
    tilt: 12,
  },
];

const SLOT_ANGLE = 360 / FEATURES.length;
const ROTATION_MS = 40000; // full orbit ~40s

const snapRotationForIndex = (index, currentRotation) => {
  const target = -index * SLOT_ANGLE;
  const k = Math.round((currentRotation - target) / 360);
  return target + k * 360;
};

function FeatureTile3D({
  feature,
  index,
  compact = false,
  interactive = false,
  isActive = false,
  onSelect,
}) {
  const { ref, handleMove, handleLeave } = useTilt(compact ? 0 : feature.tilt);
  const Icon = feature.icon;

  const handleClick = () => {
    if (interactive && onSelect) onSelect(index);
  };

  const handleKeyDown = (event) => {
    if (!interactive || !onSelect) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(index);
    }
  };

  return (
    <article
      ref={compact ? undefined : ref}
      onMouseMove={compact ? undefined : handleMove}
      onMouseLeave={compact ? undefined : handleLeave}
      onClick={interactive ? handleClick : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Focus ${feature.title}` : undefined}
      className={[
        'feature-tile-3d',
        compact ? 'w-[220px]' : feature.span,
        'preserve-3d',
        interactive ? 'feature-carousel-card cursor-pointer' : '',
        isActive ? 'is-active' : '',
      ].filter(Boolean).join(' ')}
      style={{
        '--tile-depth': feature.depth,
        '--tile-delay': `${index * 0.08}s`,
      }}
    >
      <div className={`feature-tile-inner bento-card neon-border rounded-2xl ${compact ? 'p-4' : 'p-5 sm:p-6'} h-full relative overflow-hidden`}>
        <div className={`absolute -right-6 -top-6 w-28 h-28 ${feature.glow} rounded-full blur-2xl pointer-events-none`} />

        {feature.featured && !compact && (
          <div className="absolute right-4 top-4 hidden sm:block preserve-3d" aria-hidden="true">
            <div className="feature-mini-ui glass-panel-dark rounded-lg p-2.5 w-36 float-chip shadow-xl">
              <p className="text-[9px] text-indigo-300 font-bold mb-1.5">AI on page 42</p>
              <div className="space-y-1">
                <div className="h-1 bg-white/20 rounded-full" />
                <div className="h-1 bg-indigo-400/60 rounded-full w-3/4" />
                <div className="h-1 bg-white/10 rounded-full w-5/6" />
              </div>
            </div>
          </div>
        )}

        <div className={`relative ${compact ? 'w-10 h-10 mb-3' : 'w-12 h-12 mb-4'} rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center shadow-lg`}>
          <Icon className={compact ? 'text-lg text-white' : 'text-xl text-white'} />
        </div>

        <h3 className={`relative font-bold text-white mb-1.5 ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}>
          {feature.title}
        </h3>
        <p className={`relative text-white/55 leading-relaxed ${compact ? 'text-xs' : 'text-sm'}`}>
          {feature.desc}
        </p>

        {feature.featured && !compact && (
          <div className="relative mt-5 pt-4 border-t border-white/10 grid grid-cols-3 gap-2">
            {['Summarize', 'Quiz me', 'Flashcards'].map((label) => (
              <span
                key={label}
                className="text-[10px] sm:text-xs text-center py-1.5 rounded-lg bg-white/10 border border-white/10 text-white/70 font-medium"
              >
                {label}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function FeatureCarousel3D() {
  const [rotation, setRotation] = useState(0);
  const [mode, setMode] = useState('auto');
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);

  const focusCard = useCallback((index) => {
    setMode('focus');
    setActiveIndex(index);
    setRotation((current) => snapRotationForIndex(index, current));
  }, []);

  const resumeAuto = useCallback(() => {
    setMode('auto');
  }, []);

  useEffect(() => {
    if (mode !== 'auto' || hoverPaused) return undefined;

    let frame;
    let last = performance.now();
    const speed = 360 / ROTATION_MS;

    const tick = (now) => {
      const dt = now - last;
      last = now;
      setRotation((value) => value + dt * speed);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, hoverPaused]);

  const handleKeyDown = (event) => {
    if (mode !== 'focus') return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusCard((activeIndex + 1) % FEATURES.length);
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusCard((activeIndex - 1 + FEATURES.length) % FEATURES.length);
    }
    if (event.key === 'Escape') resumeAuto();
  };

  return (
    <div
      className={[
        'feature-carousel-scene perspective-scene preserve-3d',
        mode === 'auto' ? 'is-auto' : 'is-focused',
        hoverPaused && mode === 'auto' ? 'is-hover-paused' : '',
      ].filter(Boolean).join(' ')}
      style={{ '--ring-rotation': `${rotation}deg` }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Smart studying features. Click a card to focus, or use dot navigation below."
      tabIndex={-1}
    >
      <button
        type="button"
        className="feature-carousel-hub"
        onClick={resumeAuto}
        aria-label={mode === 'auto' ? 'Smart study hub' : 'Resume auto rotation'}
        title={mode === 'focus' ? 'Resume orbit' : 'Smart study hub'}
      >
        <div className="absolute inset-0 rounded-full bg-indigo-500/20 blur-3xl scale-150 animate-pulse-glow pointer-events-none" />
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full glass-panel-dark neon-border flex flex-col items-center justify-center text-center shadow-2xl shadow-indigo-500/30 transition-transform hover:scale-105">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center mb-2 shadow-lg">
            {mode === 'focus' ? (
              <FiPlay className="text-2xl text-white ml-0.5" />
            ) : (
              <FiCpu className="text-2xl text-white" />
            )}
          </div>
          <p className="text-xs font-bold text-white tracking-wide">
            {mode === 'focus' ? 'Resume orbit' : 'Smart Hub'}
          </p>
          <p className="text-[10px] text-white/45 mt-0.5">
            {mode === 'focus' ? 'Auto spin' : `${FEATURES.length} study tools`}
          </p>
        </div>
      </button>

      <div className="feature-carousel-ring preserve-3d">
        {FEATURES.map((feature, index) => (
          <div
            key={feature.id}
            className={`feature-carousel-slot preserve-3d ${activeIndex === index && mode === 'focus' ? 'is-active' : ''}`}
            style={{ '--slot-i': index }}
          >
            <div className="feature-carousel-counter preserve-3d">
              <FeatureTile3D
                feature={feature}
                index={index}
                compact
                interactive
                isActive={mode === 'focus' && activeIndex === index}
                onSelect={focusCard}
              />
            </div>
          </div>
        ))}
      </div>

      <nav className="feature-carousel-nav" aria-label="Feature navigation">
        {FEATURES.map((feature, index) => (
          <button
            key={feature.id}
            type="button"
            onClick={() => focusCard(index)}
            className={`feature-carousel-dot ${activeIndex === index && mode === 'focus' ? 'is-active' : ''}`}
            aria-label={feature.title}
            aria-current={activeIndex === index && mode === 'focus' ? 'true' : undefined}
            title={feature.title}
          >
            <span className="sr-only">{feature.title}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function SmartStudyingSection() {
  return (
    <section className="relative py-14 sm:py-18 scene-dark overflow-hidden">
      <div className="absolute inset-0 grid-overlay opacity-50 pointer-events-none" aria-hidden="true" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] animate-pulse-glow pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-600/15 rounded-full blur-[100px] animate-aurora pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4">
        <div className="text-center mb-10 sm:mb-12 perspective-scene">
          <div className="feature-header-3d inline-block">
            <span className="inline-block px-4 py-1.5 glass-panel-dark text-indigo-200 text-xs font-bold tracking-widest uppercase rounded-full mb-4">
              Why people love us
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold mb-4 leading-tight">
              <span className="text-white/90">Not just reading.</span>
              <br />
              <span className="text-gradient-hero">Smart studying.</span>
            </h2>
            <p className="text-white/50 max-w-xl mx-auto text-sm sm:text-base leading-relaxed">
              Every tool you need to read, understand, and score better — built right into the reader.
            </p>
          </div>
        </div>

        <div className="hidden lg:block">
          <FeatureCarousel3D />
        </div>

        <div className="features-bento-grid perspective-scene preserve-3d max-w-5xl mx-auto lg:hidden">
          {FEATURES.map((feature, index) => (
            <FeatureTile3D key={feature.id} feature={feature} index={index} />
          ))}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3 perspective-scene">
          {['Page-aware AI', 'Exam-ready notes', 'Streak tracking', 'Instant search'].map((tag, i) => (
            <span
              key={tag}
              className="feature-depth-chip glass-panel-dark px-4 py-2 rounded-full text-xs font-semibold text-white/70 border border-white/10"
              style={{ '--chip-i': i }}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
