import { useState, useEffect } from 'react';
import { getCalendar } from '../../api/analyticsApi';
import { FiCalendar } from 'react-icons/fi';

const getIntensity = (minutes) => {
  if (!minutes || minutes === 0) return 'bg-gray-100';
  if (minutes < 10) return 'bg-green-100';
  if (minutes < 30) return 'bg-green-300';
  if (minutes < 60) return 'bg-green-500';
  return 'bg-green-700';
};

const ReadingCalendar = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCalendar(3)
      .then((res) => setData(res.data.data.calendar || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiCalendar className="text-green-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Calendar</h3>
        </div>
        <p className="text-sm text-gray-500">Loading calendar...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <FiCalendar className="text-green-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Calendar</h3>
        </div>
        <p className="text-sm text-gray-500">No calendar activity yet. Start reading to track your daily streak.</p>
      </div>
    );
  }

  // Build a lookup from date to minutes
  const lookup = {};
  for (const d of data) {
    lookup[d.date] = d.minutes;
  }

  // Generate last 90 days
  const days = [];
  const today = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    days.push({
      date: dateStr,
      minutes: lookup[dateStr] || 0,
      dayOfWeek: d.getDay(),
    });
  }

  const totalMinutes = data.reduce((acc, d) => acc + d.minutes, 0);
  const activeDays = data.filter((d) => d.minutes > 0).length;

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 mt-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <FiCalendar className="text-green-600" />
          <h3 className="font-semibold text-gray-900 text-sm">Reading Calendar</h3>
        </div>
        <div className="text-xs text-gray-500">
          {activeDays} active days &middot; {Math.round(totalMinutes)} min total
        </div>
      </div>

      {/* Grid */}
      <div className="flex flex-wrap gap-0.5">
        {days.map((d) => (
          <div
            key={d.date}
            className={`w-3 h-3 rounded-sm ${getIntensity(d.minutes)}`}
            title={`${d.date}: ${d.minutes} min`}
          />
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 mt-3 justify-end">
        <span className="text-[9px] text-gray-400">0 min</span>
        {['bg-gray-100', 'bg-green-100', 'bg-green-300', 'bg-green-500', 'bg-green-700'].map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span className="text-[9px] text-gray-400">60+ min</span>
      </div>
    </div>
  );
};

export default ReadingCalendar;
