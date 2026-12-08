import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNotifications, getUnreadCount, markRead, markAllRead } from '../../api/notificationApi';
import { FiBell, FiCheck } from 'react-icons/fi';

const ICON_MAP = {
  badge_earned: '🏆', streak_milestone: '🔥', doubt_upvoted: '👍', purchase_success: '📚',
  subscription_expiring: '⏰', vendor_approved: '✅', vendor_rejected: '❌', vendor_suspended: '🚫',
  vendor_restored: '🔄', book_approved: '📗', book_rejected: '📕', book_restored: '🔄',
  new_sale: '💰', new_review: '⭐', payout_processed: '💳',
  author_question_received: '❓', author_question_answered: '✅', author_question_replied: '💬', author_question_mentioned: '📣',
  new_vendor_registration: '🆕', new_book_pending: '📋', abuse_detected: '🛡️',
  system: '📢', welcome: '👋',
};

const NotificationBell = () => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);
  const navigate = useNavigate();

  const fetchUnread = async () => {
    try {
      const res = await getUnreadCount();
      setUnread(res.data.data.unreadCount);
    } catch { /* silent */ }
  };

  const fetchNotifications = async () => {
    try {
      const res = await getNotifications({ limit: 15 });
      setNotifications(res.data.data.notifications);
      setUnread(res.data.data.unreadCount);
    } catch { /* silent */ }
  };

  // Poll unread count every 30s
  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpen = () => {
    setOpen(!open);
    if (!open) fetchNotifications();
  };

  const handleClick = async (notif) => {
    if (!notif.isRead) {
      await markRead(notif._id).catch(() => {});
      setUnread((u) => Math.max(0, u - 1));
      setNotifications((prev) => prev.map((n) => n._id === notif._id ? { ...n, isRead: true } : n));
    }
    if (notif.link) {
      navigate(notif.link);
      setOpen(false);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllRead().catch(() => {});
    setUnread(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const timeAgo = (date) => {
    const mins = Math.round((Date.now() - new Date(date)) / 60000);
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins}m`;
    if (mins < 1440) return `${Math.round(mins / 60)}h`;
    return `${Math.round(mins / 1440)}d`;
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={handleOpen} className="relative p-2 text-gray-600 hover:text-indigo-600 rounded-md hover:bg-gray-50 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2" aria-label="Notifications" aria-expanded={open}>
        <FiBell className="text-lg" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-[#b91c1c] text-white text-xs font-bold rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-96 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-[480px] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900 text-sm">Notifications</h3>
            {unread > 0 && (
              <button onClick={handleMarkAllRead} className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-medium">
                <FiCheck /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-center text-gray-400 text-sm py-8">No notifications</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  onClick={() => handleClick(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 ${!n.isRead ? 'bg-indigo-50/50' : ''}`}
                >
                  <div className="flex gap-3">
                    <span className="text-lg flex-shrink-0 mt-0.5">{ICON_MAP[n.type] || '📢'}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!n.isRead ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{n.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-xs text-gray-400 mt-1">{timeAgo(n.createdAt)}</p>
                    </div>
                    {!n.isRead && <span className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0" />}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
