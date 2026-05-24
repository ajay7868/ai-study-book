import { useCallback, useRef } from 'react';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const GRADIENTS = [
  { cover: 'from-violet-600 via-indigo-600 to-blue-700', spine: 'from-violet-900 to-indigo-900' },
  { cover: 'from-fuchsia-600 via-purple-600 to-indigo-700', spine: 'from-purple-900 to-fuchsia-900' },
  { cover: 'from-cyan-500 via-blue-600 to-indigo-700', spine: 'from-blue-900 to-cyan-900' },
  { cover: 'from-amber-500 via-orange-600 to-rose-700', spine: 'from-orange-900 to-rose-900' },
  { cover: 'from-emerald-500 via-teal-600 to-cyan-700', spine: 'from-emerald-900 to-teal-900' },
];

const pickGradient = (title = '') => {
  const index = title.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % GRADIENTS.length;
  return GRADIENTS[index];
};

export default function BookCover3D({ title, author, subtitle, coverImage, className = '' }) {
  const stageRef = useRef(null);
  const tiltRef = useRef(null);
  const coverRef = useRef(null);
  const style = pickGradient(title);

  const handleMove = useCallback((event) => {
    const stage = stageRef.current;
    const tilt = tiltRef.current;
    const cover = coverRef.current;
    if (!stage || !tilt) return;

    const rect = stage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;

    stage.style.setProperty('--hero-rotate-x', `${clamp(10 + y * 16, 0, 22)}deg`);
    stage.style.setProperty('--hero-rotate-y', `${clamp(-16 + x * 24, -36, 4)}deg`);

    const rotateX = clamp(y * -14, -14, 14);
    const rotateY = clamp(x * 18, -18, 18);
    tilt.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(10px)`;

    if (cover) {
      cover.style.transform = `translateZ(16px) scale(1.04) translateX(${x * -10}px) translateY(${y * -8}px)`;
    }
  }, []);

  const handleLeave = useCallback(() => {
    if (stageRef.current) {
      stageRef.current.style.setProperty('--hero-rotate-x', '10deg');
      stageRef.current.style.setProperty('--hero-rotate-y', '-16deg');
    }
    if (tiltRef.current) {
      tiltRef.current.style.transform = 'rotateX(0deg) rotateY(0deg) translateZ(0)';
    }
    if (coverRef.current) {
      coverRef.current.style.transform = 'translateZ(16px)';
    }
  }, []);

  return (
    <div
      className={`book-cover-hero-scene perspective-scene ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="book-cover-hero-glow" aria-hidden="true" />

      <div
        ref={stageRef}
        className="book-cover-hero-stage preserve-3d"
        style={{ '--hero-rotate-x': '10deg', '--hero-rotate-y': '-16deg' }}
      >
        <div ref={tiltRef} className="book-cover-hero-tilt preserve-3d">
          <div className="book-cover-hero-book preserve-3d">
            <div className="book-3d-pages book-3d-face book-cover-hero-pages" aria-hidden="true" />
            <div className="book-3d-pages-edge book-3d-face book-cover-hero-pages-edge" aria-hidden="true" />
            <div className="book-3d-top book-3d-face book-cover-hero-top" aria-hidden="true" />
            <div
              className={`book-3d-spine book-3d-face book-cover-hero-spine bg-gradient-to-b ${style.spine}`}
              aria-hidden="true"
            />
            <div
              ref={coverRef}
              className={`book-3d-cover book-3d-face book-cover-hero-cover bg-gradient-to-br ${style.cover}`}
            >
              {coverImage ? (
                <>
                  <img src={coverImage} alt={title} className="book-3d-cover-image" draggable={false} />
                  <div className="book-3d-cover-shade book-cover-hero-image-shade" aria-hidden="true" />
                </>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-7xl font-black text-white/25">{title.charAt(0)}</span>
                </div>
              )}
              <div className="book-3d-cover-shine book-cover-hero-shine" aria-hidden="true" />
              <div className="book-3d-cover-gloss" aria-hidden="true" />
              {!coverImage && (
                <div className="book-3d-cover-content">
                  <div className="w-10 h-0.5 bg-white/35 rounded-full" />
                  <div>
                    <p className="text-white font-extrabold text-xl leading-tight line-clamp-4 drop-shadow-lg">
                      {title}
                    </p>
                    {author ? (
                      <p className="text-white/75 text-sm mt-1 line-clamp-1">{author}</p>
                    ) : null}
                    {subtitle ? (
                      <p className="text-white/55 text-xs mt-1 line-clamp-1">{subtitle}</p>
                    ) : null}
                  </div>
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-yellow-300 shadow-[0_0_8px_rgba(253,224,71,0.9)]" />
                    <div className="w-2 h-2 rounded-full bg-white/35" />
                    <div className="w-2 h-2 rounded-full bg-white/35" />
                  </div>
                </div>
              )}
            </div>
            <div className="book-3d-shadow book-3d-face book-cover-hero-shadow" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
