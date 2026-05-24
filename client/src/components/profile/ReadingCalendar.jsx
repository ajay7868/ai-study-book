import { useState, useEffect } from 'react';
import { getCalendar } from '../../api/analyticsApi';
import { FiCalendar } from 'react-icons/fi';

const getIntensity = (minutes, dark) => {
  if (!minutes || minutes === 0) return dark ? 'bg-white/8' : 'bg-gray-100';
  if (minutes < 10) return dark ? 'bg-emerald-500/30' : 'bg-green-100';
  if (minutes < 30) return dark ? 'bg-emerald-500/50' : 'bg-green-300';
  if (minutes < 60) return dark ? 'bg-emerald-400/70' : 'bg-green-500';
  return dark ? 'bg-emerald-400' : 'bg-green-700';
};

const ReadingCalendar = ({ dark = false }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCalendar(3)
      .then((res) => setData(res.data.data.calendar || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const titleClass = dark ? 'section-title text-sm' : 'font-semibold text-gray-900 text-sm';
  const mutedClass = dark ? 'text-muted text-sm' : 'text-sm text-gray-500';
  const iconClass = dark ? 'text-emerald-400' : 'text-green-600';
  const wrapClass = dark ? '' : 'glass-panel depth-card rounded-2xl p-4 mt-6';
  const metaClass = dark ? 'text-xs text-white/40' : 'text-xs text-gray-500';
  const labelClass = dark ? 'text-[9px] text-white/40' : 'text-[9px] text-gray-400';
  const legend = dark
    ? ['bg-white/8', 'bg-emerald-500/30', 'bg-emerald-500/50', 'bg-emerald-400/70', 'bg-emerald-400']
    : ['bg-gray-100', 'bg-green-100', 'bg-green-300', 'bg-green-500', 'bg-green-700'];

  if (loading) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiCalendar className={iconClass} />
          <h3 className={titleClass}>Reading Calendar</h3>
        </div>
        <p className={mutedClass}>Loading calendar...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiCalendar className={iconClass} />
          <h3 className={titleClass}>Reading Calendar</h3>
        </div>
        <p className={mutedClass}>No calendar activity yet. Start reading to track your daily streak.</p>
      </div>
    );
  }

  const lookup = {};
  for (const d of data) {
    lookup[d.date] = d.minutes;
  }

  const days = [];
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    days.push({ date: dateStr, minutes: lookup[dateStr] || 0 });
  }

  const totalMinutes = data.reduce((acc, d) => acc + d.minutes, 0);
  const activeDays = data.filter((d) => d.minutes > 0).length;

  return (
    <div className={wrapClass}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FiCalendar className={iconClass} />
          <h3 className={titleClass}>Reading Calendar</h3>
        </div>
        <div className={metaClass}>
          {activeDays} active days &middot; {Math.round(totalMinutes)} min total
        </div>
      </div>

      <div className="flex flex-wrap gap-0.5">
        {days.map((d) => (
          <div
            key={d.date}
            className={`w-3 h-3 rounded-sm ${getIntensity(d.minutes, dark)}`}
            title={`${d.date}: ${d.minutes} min`}
          />
        ))}
      </div>

      <div className="flex items-center gap-2 mt-3 justify-end">
        <span className={labelClass}>0 min</span>
        {legend.map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span className={labelClass}>60+ min</span>
      </div>
    </div>
  );
};

export default ReadingCalendar;
