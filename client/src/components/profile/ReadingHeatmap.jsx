import { useState, useEffect } from 'react';
import { getHeatmap } from '../../api/analyticsApi';
import { FiActivity } from 'react-icons/fi';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const getColor = (minutes, maxMinutes) => {
  if (!minutes || minutes === 0) return 'bg-gray-100';
  const intensity = Math.min(1, minutes / (maxMinutes * 0.7));
  if (intensity < 0.25) return 'bg-indigo-100';
  if (intensity < 0.5) return 'bg-indigo-200';
  if (intensity < 0.75) return 'bg-indigo-400';
  return 'bg-indigo-600';
};

const ReadingHeatmap = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHeatmap()
      .then((res) => setData(res.data.data.heatmap || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiActivity className="text-indigo-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Heatmap</h3>
        </div>
        <p className="text-sm text-gray-500">Loading heatmap...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiActivity className="text-indigo-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Heatmap</h3>
        </div>
        <p className="text-sm text-gray-500">No activity yet. Read for a few days to populate this heatmap.</p>
      </div>
    );
  }

  // Build lookup map
  const lookup = {};
  let maxMinutes = 0;
  for (const d of data) {
    const key = `${d.day}-${d.hour}`;
    lookup[key] = d.minutes;
    if (d.minutes > maxMinutes) maxMinutes = d.minutes;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <FiActivity className="text-indigo-600" />
        <h3 className="font-semibold text-gray-900 text-sm">Reading Heatmap</h3>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          {/* Hour labels */}
          <div className="flex items-center mb-1">
            <div className="w-10 shrink-0" />
            {HOURS.filter((h) => h % 3 === 0).map((h) => (
              <div
                key={h}
                className="text-[9px] text-gray-400"
                style={{ width: `${(100 / 8)}%` }}
              >
                {h === 0 ? '12a' : h < 12 ? `${h}a` : h === 12 ? '12p' : `${h - 12}p`}
              </div>
            ))}
          </div>

          {/* Grid */}
          {DAYS.map((dayLabel, dayIdx) => (
            <div key={dayIdx} className="flex items-center gap-0.5 mb-0.5">
              <div className="w-10 text-[10px] text-gray-500 shrink-0">{dayLabel}</div>
              {HOURS.map((hour) => {
                const minutes = lookup[`${dayIdx}-${hour}`] || 0;
                return (
                  <div
                    key={hour}
                    className={`flex-1 h-4 rounded-sm ${getColor(minutes, maxMinutes)} transition-colors`}
                    title={`${dayLabel} ${hour}:00 - ${minutes} min`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 mt-3 justify-end">
        <span className="text-[9px] text-gray-400">Less</span>
        {['bg-gray-100', 'bg-indigo-100', 'bg-indigo-200', 'bg-indigo-400', 'bg-indigo-600'].map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span className="text-[9px] text-gray-400">More</span>
      </div>
    </div>
  );
};

export default ReadingHeatmap;
