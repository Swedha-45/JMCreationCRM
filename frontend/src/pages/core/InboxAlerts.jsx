import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  Bell,
  Calendar,
  CheckSquare,
  Info,
  CheckCheck,
  Clock,
  Loader2,
  AlertCircle,
  Inbox,
  FileText,
  MessageSquare,
  Layers
} from 'lucide-react';

const InboxAlerts = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'message' | 'project' | 'task' | 'meeting' | 'invoice'
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Real-time update when a new notification arrives via Socket.io
  useEffect(() => {
    if (!socket) return;
    const handleNewNotif = (incoming) => {
      if (incoming?._id) {
        setNotifications((prev) =>
          prev.some((n) => n._id === incoming._id) ? prev : [incoming, ...prev]
        );
      } else {
        fetchNotifications();
      }
    };
    socket.on('newNotification', handleNewNotif);
    return () => {
      socket.off('newNotification', handleNewNotif);
    };
  }, [socket, fetchNotifications]);

  // Mark single notification as read & navigate to relevant page
  const handleCardClick = async (notif) => {
    if (!notif.isRead) {
      // Optimistically update local state
      setNotifications(prev =>
        prev.map(n => (n._id === notif._id ? { ...n, isRead: true } : n))
      );

      try {
        await api.put(`/notifications/${notif._id}`);
        window.dispatchEvent(new Event('notificationsUpdated'));
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    // Navigate based on notification type
    if (notif.type === 'task') {
      navigate('/todo');
    } else if (notif.type === 'meeting') {
      navigate('/calendar');
    } else if (notif.type === 'message') {
      navigate('/messaging');
    } else if (notif.type === 'project') {
      navigate('/project-tracking');
    } else if (notif.type === 'invoice') {
      navigate(user?.role === 'client' ? '/my-portal' : '/client-portal');
    }
  };

  // Mark all as read
  const handleMarkAllAsRead = async () => {
    if (notifications.every(n => n.isRead)) return;

    setIsMarkingAll(true);
    // Optimistically update
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));

    try {
      await api.put('/notifications/read-all');
      window.dispatchEvent(new Event('notificationsUpdated'));
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    } finally {
      setIsMarkingAll(false);
    }
  };

  // Helper to format relative or exact time
  const formatTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Counts
  const unreadCount = notifications.filter(n => !n.isRead).length;

  // Filtered List
  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.isRead;
    if (filter === 'message') return n.type === 'message';
    if (filter === 'project') return n.type === 'project';
    if (filter === 'meeting') return n.type === 'meeting';
    if (filter === 'task') return n.type === 'task';
    if (filter === 'invoice') return n.type === 'invoice';
    return true;
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <Bell className="text-primary" size={28} /> Inbox & Alerts
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/20 text-primary border border-primary/30">
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="text-sm text-gray-400 mt-1">
            Stay informed about scheduled meetings, assigned tasks, and platform updates.
          </p>
        </div>

        {/* Action Button: Mark All as Read */}
        <button
          onClick={handleMarkAllAsRead}
          disabled={isMarkingAll || unreadCount === 0}
          className="px-4 py-2 bg-surface hover:bg-surface/80 border border-border text-xs font-medium text-gray-200 rounded-xl flex items-center gap-2 shadow-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isMarkingAll ? (
            <Loader2 size={15} className="animate-spin text-primary" />
          ) : (
            <CheckCheck size={16} className="text-primary" />
          )}
          Mark All as Read
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'all'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'unread'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Unread ({unreadCount})
        </button>
        <button
          onClick={() => setFilter('message')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'message'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Messages ({notifications.filter(n => n.type === 'message').length})
        </button>
        <button
          onClick={() => setFilter('project')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'project'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Projects ({notifications.filter(n => n.type === 'project').length})
        </button>
        <button
          onClick={() => setFilter('task')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'task'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Tasks ({notifications.filter(n => n.type === 'task').length})
        </button>
        <button
          onClick={() => setFilter('meeting')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'meeting'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Meetings ({notifications.filter(n => n.type === 'meeting').length})
        </button>
        <button
          onClick={() => setFilter('invoice')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            filter === 'invoice'
              ? 'bg-primary text-white'
              : 'bg-surface/50 text-gray-400 hover:text-white border border-border'
          }`}
        >
          Invoices ({notifications.filter(n => n.type === 'invoice').length})
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {/* Notifications List */}
      {loading ? (
        <div className="h-64 flex flex-col items-center justify-center text-primary gap-3">
          <Loader2 className="animate-spin" size={32} />
          <p className="text-xs text-gray-400">Loading notifications...</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="bg-surface/40 border border-border rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-2xl bg-surface border border-border flex items-center justify-center text-gray-400 mb-4 shadow-inner">
            <Inbox size={28} />
          </div>
          <h3 className="text-base font-semibold text-white">No notifications</h3>
          <p className="text-xs text-gray-400 max-w-sm mt-1">
            {filter === 'unread'
              ? 'You are all caught up! No unread notifications.'
              : filter === 'meeting'
              ? 'No meeting notifications recorded yet.'
              : 'Your inbox is clear. You will be notified when meetings or tasks are assigned.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notif) => {
            const isUnread = notif.isRead === false;

            return (
              <div
                key={notif._id}
                onClick={() => handleCardClick(notif)}
                className={`group relative p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer ${
                  isUnread
                    ? 'bg-surface/80 border-primary/40 shadow-md shadow-primary/10 hover:border-primary'
                    : 'bg-surface/40 border-border/80 hover:bg-surface/60 hover:border-border opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Left Icon */}
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                      notif.type === 'meeting'
                        ? 'bg-teal-500/10 border-teal-500/20 text-teal-400'
                        : notif.type === 'task'
                        ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                        : notif.type === 'message'
                        ? 'bg-sky-500/10 border-sky-500/20 text-sky-400'
                        : notif.type === 'project'
                        ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                        : notif.type === 'invoice'
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                    }`}
                  >
                    {notif.type === 'meeting' ? (
                      <Calendar size={20} />
                    ) : notif.type === 'task' ? (
                      <CheckSquare size={20} />
                    ) : notif.type === 'message' ? (
                      <MessageSquare size={20} />
                    ) : notif.type === 'project' ? (
                      <Layers size={20} />
                    ) : notif.type === 'invoice' ? (
                      <FileText size={20} />
                    ) : (
                      <Info size={20} />
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pr-6">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`text-sm font-semibold truncate ${
                          isUnread ? 'text-white' : 'text-gray-300'
                        }`}
                      >
                        {notif.title}
                      </h4>
                      {/* Type Badge */}
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-surface border border-border text-gray-400">
                        {notif.type}
                      </span>
                    </div>

                    <p className="text-xs text-gray-400 mt-1 leading-relaxed whitespace-pre-wrap">
                      {notif.message}
                    </p>

                    <div className="flex items-center gap-2 mt-2.5 text-[11px] text-gray-500">
                      <Clock size={12} />
                      <span>{formatTime(notif.createdAt)}</span>
                    </div>
                  </div>

                  {/* Right Status Dot */}
                  <div className="flex items-center self-center shrink-0">
                    {isUnread ? (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_10px_rgba(40,104,198,0.9)] animate-pulse"
                        title="Unread notification (click to mark as read)"
                      />
                    ) : (
                      <span className="text-[11px] text-gray-600 font-medium">Read</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default InboxAlerts;
