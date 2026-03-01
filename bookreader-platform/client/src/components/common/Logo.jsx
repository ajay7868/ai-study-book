const Logo = ({ size = 'default', dark = false }) => {
  const sizes = {
    small: { icon: 28, text: 'text-base sm:text-lg', gap: 'gap-1.5' },
    default: { icon: 36, text: 'text-lg sm:text-xl', gap: 'gap-2' },
    large: { icon: 44, text: 'text-2xl sm:text-3xl', gap: 'gap-3' },
    hero: { icon: 56, text: 'text-3xl sm:text-5xl', gap: 'gap-3 sm:gap-4' },
  };

  const s = sizes[size] || sizes.default;

  return (
    <div className={`flex items-center ${s.gap}`}>
      <svg
        width={s.icon}
        height={s.icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Book shape - open book */}
        <defs>
          <linearGradient id="bookGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id="pageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>
          <linearGradient id="capGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#f97316" />
          </linearGradient>
        </defs>

        {/* Background circle */}
        <circle cx="32" cy="32" r="30" fill="url(#bookGrad)" />

        {/* Open book - left page */}
        <path
          d="M14 20 C14 18 16 16 18 16 L30 16 L30 46 L18 46 C16 46 14 44 14 42 Z"
          fill="white"
          opacity="0.95"
        />
        {/* Open book - right page */}
        <path
          d="M34 16 L46 16 C48 16 50 18 50 20 L50 42 C50 44 48 46 46 46 L34 46 Z"
          fill="white"
          opacity="0.85"
        />
        {/* Book spine */}
        <path
          d="M30 16 L32 14 L34 16 L34 46 L32 48 L30 46 Z"
          fill="url(#pageGrad)"
          opacity="0.9"
        />

        {/* Text lines on left page */}
        <line x1="17" y1="22" x2="27" y2="22" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="17" y1="26" x2="25" y2="26" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="17" y1="30" x2="27" y2="30" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="17" y1="34" x2="23" y2="34" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />

        {/* Text lines on right page */}
        <line x1="37" y1="22" x2="47" y2="22" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="37" y1="26" x2="45" y2="26" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="37" y1="30" x2="47" y2="30" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="37" y1="34" x2="43" y2="34" stroke="#c7d2fe" strokeWidth="1.5" strokeLinecap="round" />

        {/* Graduation cap */}
        <polygon
          points="32,8 22,14 32,18 42,14"
          fill="url(#capGrad)"
        />
        <line x1="42" y1="14" x2="42" y2="20" stroke="#f59e0b" strokeWidth="1.5" />
        <circle cx="42" cy="21" r="1.5" fill="#f59e0b" />

        {/* Small sparkle */}
        <circle cx="48" cy="10" r="1.5" fill="#fbbf24" opacity="0.9" />
        <circle cx="16" cy="12" r="1" fill="#fbbf24" opacity="0.7" />
      </svg>

      <div className="flex flex-col leading-tight">
        <span className={`${s.text} font-extrabold tracking-tight`}>
          <span className={dark ? 'text-white' : 'text-indigo-600'}>Study</span>
          <span className={dark ? 'text-white/70 font-light' : 'text-gray-500 font-light'}>With</span>
          <span className={dark ? 'text-white' : 'text-blue-600'}>PathShala</span>
        </span>
      </div>
    </div>
  );
};

export default Logo;
