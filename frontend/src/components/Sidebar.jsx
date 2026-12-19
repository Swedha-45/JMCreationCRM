import { useEffect, useState, useCallback } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../api/axios';
import {
  LayoutDashboard, MessageSquare, Inbox, CheckSquare, BarChart3,
  Calendar, Phone, Video, Clock, Users, Briefcase, Kanban,
  Ticket, FileText, UserCircle, LogOut, Star, ChevronDown, Layers, X,
  IndianRupee, Receipt, BookOpen, Percent, ShieldCheck, Wallet, CreditCard
} from 'lucide-react';

const Sidebar = ({ isOpen = false, onClose }) => {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    if (!user || !['director', 'employee', 'intern'].includes(user.role)) return;
    try {
      const res = await api.get('/notifications/unread-count');
      setUnreadCount(Number(res.data?.count) || 0);
    } catch {
      // Fail silently in sidebar badge
    }
  }, [user]);

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount, location.pathname]);

  useEffect(() => {
    if (!user || !['director', 'employee', 'intern'].includes(user.role)) return;
    const handleUpdate = () => fetchUnreadCount();
    window.addEventListener('notificationsUpdated', handleUpdate);
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => {
      window.removeEventListener('notificationsUpdated', handleUpdate);
      clearInterval(interval);
    };
  }, [user, fetchUnreadCount]);

  useEffect(() => {
    if (!socket || !user || !['director', 'employee', 'intern'].includes(user.role)) return;
    const handleNewNotification = () => {
      fetchUnreadCount();
    };
    socket.on('newNotification', handleNewNotification);
    return () => {
      socket.off('newNotification', handleNewNotification);
    };
  }, [socket, user, fetchUnreadCount]);

  // Close drawer on Escape key when open on mobile
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Menu structure with strict role-based isolation
  const menuItems = [
    // 0. CLIENT EXCLUSIVE WORKSPACE (Only visible when role === 'client')
    { group: 'CLIENT WORKSPACE', roles: ['client'] },
    { name: 'My Portal', path: '/my-portal', icon: <LayoutDashboard size={18} />, roles: ['client'] },
    { name: 'Messaging Hub', path: '/messaging', icon: <MessageSquare size={18} />, roles: ['client'] },
    { name: 'My Profile', path: '/profile', icon: <UserCircle size={18} />, roles: ['client'] },

    // 1. TOP PRIORITY: TEAM & HUMAN RESOURCES
    { group: 'TEAM & HUMAN RESOURCES', roles: ['director', 'employee', 'intern'] },
    { name: 'Attendance & Time', path: '/attendance', icon: <Clock size={18} />, roles: ['director'] },
    { name: 'HR Directory', path: '/hr', icon: <Users size={18} />, roles: ['director'] },
    { name: 'Internship Hub', path: '/internships', icon: <Briefcase size={18} />, roles: ['director', 'employee', 'intern'] },

    // 2. TOP PRIORITY: CLIENT SUPPORT & OPERATIONS
    { group: 'CLIENT SUPPORT & OPERATIONS', roles: ['director', 'employee', 'intern'] },
    { name: 'Client Portal', path: '/client-portal', icon: <Users size={18} />, roles: ['director'] },
    { name: 'Client Dashboard', path: '/my-portal', icon: <Layers size={18} />, roles: ['director'] },
    { name: 'Support Tickets', path: '/tickets', icon: <Ticket size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Contracts & E-Sign', path: '/contracts', icon: <FileText size={18} />, roles: ['director'] },

    // 2B. FINANCE & ACCOUNTS (Strictly Director & Accountant ONLY)
    { group: 'FINANCE & ACCOUNTS', roles: ['director', 'accountant'] },
    { name: 'Finance Dashboard', path: '/accounts', icon: <IndianRupee size={18} />, roles: ['director', 'accountant'] },
    { name: 'Invoice Ledger', path: '/accounts/invoices', icon: <FileText size={18} />, roles: ['director', 'accountant'] },
    { name: 'Approval Queue', path: '/accounts/approvals', icon: <ShieldCheck size={18} />, roles: ['director'] },
    { name: 'Payments', path: '/accounts/payments', icon: <Receipt size={18} />, roles: ['director', 'accountant'] },
    { name: 'Salary Payroll', path: '/accounts/salary', icon: <Wallet size={18} />, roles: ['director', 'accountant'] },
    { name: 'Company Expenses', path: '/accounts/expenses', icon: <CreditCard size={18} />, roles: ['director', 'accountant'] },
    { name: 'Client Ledgers', path: '/accounts/ledgers', icon: <BookOpen size={18} />, roles: ['director', 'accountant'] },
    { name: 'GST Reports', path: '/accounts/gst', icon: <Percent size={18} />, roles: ['director', 'accountant'] },
    { name: 'My Profile', path: '/profile', icon: <UserCircle size={18} />, roles: ['accountant'] },

    // 3. CORE WORKSPACE
    { group: 'CORE WORKSPACE', roles: ['director', 'employee', 'intern'] },
    { name: 'Overview', path: '/overview', icon: <LayoutDashboard size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Inbox & Alerts', path: '/inbox', icon: <Inbox size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Personal ToDo', path: '/todo', icon: <CheckSquare size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Analytics Console', path: '/analytics', icon: <BarChart3 size={18} />, roles: ['director'] },

    // 4. COMMUNICATION HUB
    { group: 'COMMUNICATION HUB', roles: ['director', 'employee', 'intern'] },
    { name: 'Workspace Calendar', path: '/calendar', icon: <Calendar size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Messaging Hub', path: '/messaging', icon: <MessageSquare size={18} />, roles: ['director', 'employee', 'intern', 'client'] },
    { name: 'Outbound Calls', path: '/calls', icon: <Phone size={18} />, roles: ['director'] },
    { name: 'Video Meetings', path: '/video', icon: <Video size={18} />, roles: ['director', 'employee', 'intern'] },

    // 5. PROJECTS & OPERATIONS
    { group: 'PROJECTS & OPERATIONS', roles: ['director', 'employee', 'intern'] },
    { name: 'Project Tracking', path: '/project-tracking', icon: <Layers size={18} />, roles: ['director', 'employee', 'intern'] },
    { name: 'Project Progress', path: '/projects', icon: <LayoutDashboard size={18} />, roles: ['director', 'employee', 'intern'] },

    // 6. SYSTEM
    { group: 'SYSTEM & ADMINISTRATION', roles: ['director', 'employee', 'intern'] },
    { name: 'My Profile', path: '/profile', icon: <UserCircle size={18} />, roles: ['director', 'employee', 'intern', 'client'] },
  ];

  return (
    <>
      {/* Mobile / Tablet Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={() => onClose?.()}
          aria-hidden="true"
          className="lg:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-sm transition-opacity"
        />
      )}

      <aside
        className={`w-72 sm:w-64 h-[100dvh] lg:h-screen bg-[#0A1C3D]/95 lg:bg-[#0A1C3D]/90 backdrop-blur-xl border-r border-[#91D2F4]/15 flex flex-col fixed left-0 top-0 z-50 shadow-[8px_0_32px_rgba(4,9,24,0.55)] transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        {/* Subtle Ambient Violet/Royal Top Sheen inside Sidebar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#3F3381]/25 via-[#2868C6]/10 to-transparent"
        />

        {/* Logo + Mobile Close */}
        <div className="relative h-16 flex items-center justify-between px-5 sm:px-6 border-b border-[#91D2F4]/12 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2868C6] via-[#3F3381] to-[#CBA2EA] flex items-center justify-center shadow-[0_0_16px_rgba(40,104,198,0.5)] border border-[#91D2F4]/30">
              <Layers size={16} className="text-white" />
            </div>
            <h1 className="text-base font-extrabold tracking-wider bg-gradient-to-r from-[#91D2F4] via-white to-[#CBA2EA] bg-clip-text text-transparent">
              JM CREATIONS
            </h1>
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <div className="relative flex-1 overflow-y-auto py-4 px-3 space-y-1 custom-scrollbar">
          {menuItems.map((item, index) => {
            if (item.group) {
              if (!item.roles.includes(user?.role)) return null;
              return (
                <div key={index} className="pt-5 pb-2 px-3 flex justify-between items-center">
                  <span className="text-[10px] font-bold text-[#91D2F4]/70 tracking-wider truncate">{item.group}</span>
                  <ChevronDown size={14} className="text-[#CBA2EA]/50 shrink-0" />
                </div>
              );
            }

            if (!item.roles.includes(user?.role)) return null;

            return (
              <motion.div
                key={`${item.path}-${index}`}
                whileHover={shouldReduceMotion ? {} : { x: 3 }}
                transition={{ duration: 0.18 }}
              >
                <NavLink
                  to={item.path}
                  end={item.path === '/accounts'}
                  onClick={() => onClose?.()}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 lg:py-2 rounded-xl transition-all duration-200 text-sm ${
                      isActive
                        ? 'bg-gradient-to-r from-[#1D1F5A]/90 to-[#2868C6]/25 text-[#91D2F4] border-l-2 border-[#91D2F4] font-semibold shadow-[0_4px_16px_rgba(40,104,198,0.2)]'
                        : 'text-gray-300/80 hover:bg-[#1D1F5A]/40 hover:text-white'
                    }`
                  }
                >
                  <span className="shrink-0 flex items-center justify-center">{item.icon}</span>
                  <span className="truncate flex-1">{item.name}</span>
                  {item.path === '/inbox' && unreadCount > 0 && (
                    <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.5)] shrink-0">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              </motion.div>
            );
          })}
        </div>

        {/* User Profile */}
        <div className="relative p-3.5 pb-safe border-t border-[#91D2F4]/12 bg-[#0A1C3D]/95">
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#1D1F5A]/45 border border-[#91D2F4]/15">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2868C6] to-[#3F3381] border border-[#91D2F4]/40 flex items-center justify-center text-white font-bold text-sm shrink-0">
                {user?.name?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate w-28 sm:w-24">{user?.name}</p>
                <p className="text-[10px] text-[#CBA2EA] capitalize">{user?.role}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Log Out"
              className="p-1.5 text-gray-400 hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <LogOut size={17} className="shrink-0" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;