import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationsAPI } from '../services/api';
import { getSocket, joinUserRoom } from '../services/socket';

const NotificationBell = ({ user }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const dropdownRef = useRef(null);
  const toastTimerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.id) return undefined;

    loadNotifications();

    const socket = getSocket();
    joinUserRoom(user.id);

    const handleNewNotification = (notif) => {
      if (!notif || Number(notif.recipient_id) !== Number(user.id)) return;

      setNotifications((prev) => {
        if (prev.some((n) => Number(n.id) === Number(notif.id))) return prev;
        return [notif, ...prev];
      });
      setUnreadCount((prev) => prev + 1);

      setToast(notif);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 6000);
    };

    socket.on('notification:new', handleNewNotification);

    return () => {
      socket.off('notification:new', handleNewNotification);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [user?.id]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await notificationsAPI.getAll();
      setNotifications(res.data || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const handleMarkAsRead = async (notif) => {
    try {
      if (!notif.is_read) {
        const res = await notificationsAPI.markAsRead(notif.id);
        setNotifications((prev) =>
          prev.map((n) => (Number(n.id) === Number(notif.id) ? { ...n, is_read: true } : n))
        );
        setUnreadCount(res.unreadCount ?? Math.max(0, unreadCount - 1));
      }
    } catch (error) {
      console.error('Error marking notification read:', error);
    }
  };

  const handleNotificationClick = async (notif) => {
    await handleMarkAsRead(notif);
    setOpen(false);
    setToast(null);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsAPI.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications read:', error);
    }
  };

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="relative p-2 text-gray-600 hover:text-primary-600 focus:outline-none"
          aria-label="Notifications"
        >
          <span className="text-xl">🔔</span>
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50 overflow-hidden">
            <div className="flex justify-between items-center px-4 py-3 border-b bg-gray-50">
              <h3 className="font-bold text-gray-800 text-sm">
                Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
              </h3>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs text-primary-600 hover:text-primary-700 font-semibold"
                >
                  Mark all as read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
              {notifications.length === 0 ? (
                <p className="text-center text-sm text-gray-500 py-8">
                  No notifications yet
                </p>
              ) : (
                notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition flex items-start gap-2 ${
                      !notif.is_read ? 'bg-primary-50' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${
                        !notif.is_read ? 'bg-primary-600' : 'bg-transparent'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-800 truncate">
                        {notif.title}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">{notif.message}</p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        {new Date(notif.created_at).toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Notification Toast Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-white border-l-4 border-primary-600 rounded-lg shadow-2xl p-4 flex items-start gap-3">
          <span className="text-xl">🔔</span>
          <div
            className="flex-1 cursor-pointer"
            onClick={() => handleNotificationClick(toast)}
          >
            <p className="text-sm font-bold text-gray-800">{toast.title}</p>
            <p className="text-xs text-gray-600 mt-0.5">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export default NotificationBell;
