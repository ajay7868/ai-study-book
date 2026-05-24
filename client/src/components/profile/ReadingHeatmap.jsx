import { useState, useEffect } from 'react';
import { getHeatmap } from '../../api/analyticsApi';
import { FiActivity } from 'react-icons/fi';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const getColor = (minutes, maxMinutes, dark) => {
  if (!minutes || minutes === 0) return dark ? 'bg-white/8' : 'bg-gray-100';
  const intensity = Math.min(1, minutes / (maxMinutes * 0.7));
  if (dark) {
    if (intensity < 0.25) return 'bg-indigo-500/30';
    if (intensity < 0.5) return 'bg-indigo-500/50';
    if (intensity < 0.75) return 'bg-indigo-400/70';
    return 'bg-indigo-400';
  }
  if (intensity < 0.25) return 'bg-indigo-100';
  if (intensity < 0.5) return 'bg-indigo-200';
  if (intensity < 0.75) return 'bg-indigo-400';
  return 'bg-indigo-600';
};

const ReadingHeatmap = ({ dark = false }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHeatmap()
      .then((res) => setData(res.data.data.heatmap || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const titleClass = dark ? 'section-title text-sm' : 'font-semibold text-gray-900 text-sm';
  const mutedClass = dark ? 'text-muted text-sm' : 'text-sm text-gray-500';
  const iconClass = dark ? 'text-indigo-400' : 'text-indigo-600';
  const wrapClass = dark ? '' : 'glass-panel depth-card rounded-2xl p-4 mt-6';
  const labelClass = dark ? 'text-white/40' : 'text-gray-400';
  const dayClass = dark ? 'text-white/50' : 'text-gray-500';
  const legend = dark
    ? ['bg-white/8', 'bg-indigo-500/30', 'bg-indigo-500/50', 'bg-indigo-400/70', 'bg-indigo-400']
    : ['bg-gray-100', 'bg-indigo-100', 'bg-indigo-200', 'bg-indigo-400', 'bg-indigo-600'];

  if (loading) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiActivity className={iconClass} />
          <h3 className={titleClass}>Reading Heatmap</h3>
        </div>
        <p className={mutedClass}>Loading heatmap...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className={wrapClass}>
        <div className="flex items-center gap-2 mb-1">
          <FiActivity className={iconClass} />
          <h3 className={titleClass}>Reading Heatmap</h3>
        </div>
        <p className={mutedClass}>No activity yet. Read for a few days to populate this heatmap.</p>
      </div>
    );
  }

  const lookup = {};
  let maxMinutes = 0;
  for (const d of data) {
    lookup[`${d.day}-${d.hour}`] = d.minutes;
    if (d.minutes > maxMinutes) maxMinutes = d.minutes;
  }

  const dayTotals = DAYS.map((dayLabel, dayIdx) => ({
    dayLabel,
    minutes: data
      .filter((entry) => entry.day === dayIdx)
      .reduce((sum, entry) => sum + entry.minutes, 0),
  })).sort((a, b) => b.minutes - a.minutes);

  const topHours = HOURS.map((hour) => ({
    hour,
    minutes: data
      .filter((entry) => entry.hour === hour)
      .reduce((sum, entry) => sum + entry.minutes, 0),
  }))
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 4);

  const formatHour = (hour) => (hour === 0 ? '12a' : hour < 12 ? `${hour}a` : hour === 12 ? '12p' : `${hour - 12}p`);

  return (
    <div className={wrapClass}>
      <div className="flex items-center gap-2 mb-4">
        <FiActivity className={iconClass} />
        <h3 className={titleClass}>Reading Heatmap</h3>
      </div>

      <div className="md:hidden space-y-4">
        <div>
          <p className={`text-xs font-medium mb-2 ${dark ? 'text-white/50' : 'text-gray-500'}`}>
            Best reading days
          </p>
          <div className="space-y-2">
            {dayTotals.slice(0, 4).map(({ dayLabel, minutes }) => (
              <div key={dayLabel} className="flex items-center gap-2">
                <span className={`w-9 text-xs ${dayClass}`}>{dayLabel}</span>
                <div className={dark ? 'h-2 flex-1 bg-white/10 rounded-full overflow-hidden' : 'h-2 flex-1 bg-gray-100 rounded-full overflow-hidden'}>
                  <div
                    className={dark ? 'h-full bg-indigo-400 rounded-full' : 'h-full bg-indigo-500 rounded-full'}
                    style={{ width: `${Math.max(6, (minutes / Math.max(1, dayTotals[0]?.minutes || 1)) * 100)}%` }}
                  />
                </div>
                <span className={`text-[10px] ${labelClass}`}>{Math.round(minutes)}m</span>
              </div>
            ))}
          </div>
        </div>

        {topHours.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {topHours.map(({ hour, minutes }) => (
              <span
                key={hour}
                className={dark ? 'px-2.5 py-1 rounded-full bg-white/10 text-white/60 text-xs' : 'px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600 text-xs'}
              >
                {formatHour(hour)} · {Math.round(minutes)}m
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="hidden md:block overflow-x-auto">
        <div className="min-w-[600px]">
          <div className="flex items-center mb-1">
            <div className="w-10 shrink-0" />
            {HOURS.filter((h) => h % 3 === 0).map((h) => (
              <div key={h} className={`text-[9px] ${labelClass}`} style={{ width: `${(100 / 8)}%` }}>
                {formatHour(h)}
              </div>
            ))}
          </div>

          {DAYS.map((dayLabel, dayIdx) => (
            <div key={dayIdx} className="flex items-center gap-0.5 mb-0.5">
              <div className={`w-10 text-[10px] ${dayClass} shrink-0`}>{dayLabel}</div>
              {HOURS.map((hour) => {
                const minutes = lookup[`${dayIdx}-${hour}`] || 0;
                return (
                  <div
                    key={hour}
                    className={`flex-1 h-4 rounded-sm ${getColor(minutes, maxMinutes, dark)} transition-colors`}
                    title={`${dayLabel} ${hour}:00 - ${minutes} min`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3 justify-end">
        <span className={`text-[9px] ${labelClass}`}>Less</span>
        {legend.map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span className={`text-[9px] ${labelClass}`}>More</span>
      </div>
    </div>
  );
};

export default ReadingHeatmap;
