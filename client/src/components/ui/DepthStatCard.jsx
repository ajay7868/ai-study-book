import { useTilt } from '../../hooks/useTilt';

const TONE_STYLES = {
  indigo: {
    icon: 'from-indigo-500 to-violet-600 shadow-indigo-500/40',
    glow: 'bg-indigo-500/20',
    value: 'text-white',
  },
  green: {
    icon: 'from-emerald-500 to-teal-600 shadow-emerald-500/40',
    glow: 'bg-emerald-500/20',
    value: 'text-white',
  },
  blue: {
    icon: 'from-sky-500 to-blue-600 shadow-sky-500/40',
    glow: 'bg-sky-500/20',
    value: 'text-white',
  },
  amber: {
    icon: 'from-amber-400 to-orange-500 shadow-amber-500/40',
    glow: 'bg-amber-500/20',
    value: 'text-white',
  },
};

export default function DepthStatCard({ icon: Icon, label, value, tone = 'indigo' }) {
  const { ref, handleMove, handleLeave } = useTilt(12);
  const styles = TONE_STYLES[tone] || TONE_STYLES.indigo;

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="bento-card neon-border rounded-2xl p-4 sm:p-5 relative overflow-hidden will-change-transform"
    >
      <div className={`absolute -right-4 -top-4 w-24 h-24 ${styles.glow} rounded-full blur-2xl pointer-events-none`} />
      <div className={`relative w-11 h-11 rounded-xl bg-gradient-to-br ${styles.icon} text-white flex items-center justify-center mb-3 shadow-lg`}>
        <Icon className="text-xl" />
      </div>
      <p className="relative text-xs sm:text-sm text-white/50 font-medium">{label}</p>
      <p className={`relative text-2xl sm:text-3xl font-extrabold mt-1 tracking-tight ${styles.value}`}>
        {value}
      </p>
    </div>
  );
}
