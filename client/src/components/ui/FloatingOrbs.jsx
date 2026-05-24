const ORBS = [
  { className: 'top-[8%] left-[6%] w-56 h-56 bg-indigo-400/25 animate-float-slow', blur: 'blur-3xl' },
  { className: 'top-[20%] right-[8%] w-72 h-72 bg-purple-400/20 animate-float-medium', blur: 'blur-3xl' },
  { className: 'bottom-[15%] left-[30%] w-64 h-64 bg-blue-400/15 animate-float-reverse', blur: 'blur-3xl' },
  { className: 'bottom-[25%] right-[20%] w-40 h-40 bg-amber-300/20 animate-pulse-glow', blur: 'blur-2xl' },
];

export default function FloatingOrbs({ variant = 'light' }) {
  const opacity = variant === 'dark' ? 'opacity-100' : 'opacity-80';

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${opacity}`} aria-hidden="true">
      {ORBS.map((orb) => (
        <div
          key={orb.className}
          className={`absolute rounded-full ${orb.className} ${orb.blur}`}
        />
      ))}
    </div>
  );
}
