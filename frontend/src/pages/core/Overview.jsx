import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  ArrowUpRight,
  ArrowDownRight,
  Users,
  CheckCircle,
  Clock,
  Briefcase,
  Activity,
  ChevronRight,
  Plus,
  Check,
  Loader2,
  Ticket as TicketIcon,
  Bell,
  Layers,
} from 'lucide-react';
import GlassCard from '../../components/GlassCard';
import SmoothAccordion from '../../components/SmoothAccordion';

const Overview = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDirector = user?.role === 'director';

  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const fetchOverviewData = useCallback(async () => {
    setLoading(true);
    try {
      const requests = [
        api.get('/tasks').catch(() => ({ data: { data: [] } })),
        api.get('/projects').catch(() => ({ data: { data: [] } })),
        api.get('/tickets').catch(() => ({ data: { data: [] } })),
        api.get('/notifications').catch(() => ({ data: { data: [] } })),
      ];

      if (isDirector) {
        requests.push(api.get('/clients').catch(() => ({ data: { data: [] } })));
        requests.push(api.get('/users').catch(() => ({ data: { data: [] } })));
      }

      const results = await Promise.all(requests);
      const tasksList = results[0].data?.data || (Array.isArray(results[0].data) ? results[0].data : []);
      const projectsList = results[1].data?.data || [];
      const ticketsList = results[2].data?.data || [];
      const notifList = results[3].data?.data || [];

      setTasks(tasksList);
      setProjects(projectsList);
      setTickets(ticketsList);
      setNotifications(notifList);

      if (isDirector) {
        setClients(results[4]?.data?.data || []);
        setTeamUsers(results[5]?.data?.data || []);
      }
    } catch (err) {
      console.error('Failed to load overview metrics:', err);
    } finally {
      setLoading(false);
    }
  }, [isDirector]);

  useEffect(() => {
    fetchOverviewData();
  }, [fetchOverviewData]);

  // Dynamic Metric Stats strictly from DB
  const stats = useMemo(() => {
    const completedTasksCount = tasks.filter(
      (t) => String(t.status || '').toLowerCase() === 'completed'
    ).length;
    const taskRate =
      tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

    if (isDirector) {
      const totalPendingInvoices = clients.reduce((sum, client) => {
        const clientPending = (client.services || []).reduce((sAcc, srv) => {
          const agreed = Number(srv.agreedPrice) || 0;
          const paid = Number(srv.paidAmount) || 0;
          return sAcc + Math.max(0, agreed - paid);
        }, 0);
        return sum + clientPending;
      }, 0);

      return [
        {
          label: 'Active Clients',
          value: String(clients.length),
          icon: <Briefcase size={20} />,
          trend: `${projects.length} tracked projects`,
          positive: true,
        },
        {
          label: 'Tasks Completed',
          value: `${taskRate}%`,
          icon: <CheckCircle size={20} />,
          trend: `${completedTasksCount} of ${tasks.length} tasks`,
          positive: taskRate >= 50 || tasks.length === 0,
        },
        {
          label: 'Pending Invoices',
          value: `₹ ${totalPendingInvoices.toLocaleString('en-IN')}`,
          icon: <Clock size={20} />,
          trend: totalPendingInvoices === 0 ? 'All cleared' : 'Outstanding balance',
          positive: totalPendingInvoices === 0,
        },
        {
          label: 'Team Members',
          value: String(teamUsers.length),
          icon: <Users size={20} />,
          trend: `${teamUsers.filter((u) => u.role === 'intern').length} interns active`,
          positive: true,
        },
      ];
    }

    const openTicketsCount = tickets.filter((t) => t.status !== 'Resolved').length;
    const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;

    return [
      {
        label: 'Active Projects',
        value: String(projects.length),
        icon: <Layers size={20} />,
        trend: `${projects.filter((p) => p.stage === 'Completed').length} completed`,
        positive: true,
      },
      {
        label: 'Tasks Completed',
        value: `${taskRate}%`,
        icon: <CheckCircle size={20} />,
        trend: `${completedTasksCount} of ${tasks.length} tasks`,
        positive: taskRate >= 50 || tasks.length === 0,
      },
      {
        label: 'Open Tickets',
        value: String(openTicketsCount),
        icon: <TicketIcon size={20} />,
        trend: `${tickets.length} total tickets`,
        positive: openTicketsCount === 0,
      },
      {
        label: 'Unread Alerts',
        value: String(unreadNotifsCount),
        icon: <Bell size={20} />,
        trend: `${notifications.length} total alerts`,
        positive: unreadNotifsCount === 0,
      },
    ];
  }, [isDirector, clients, tasks, teamUsers, projects, tickets, notifications]);

  // Dynamic Recent Activity built exclusively from database records
  const recentActivityItems = useMemo(() => {
    const items = [];

    tasks.slice(0, 4).forEach((t) => {
      items.push({
        id: `task-${t._id}`,
        timestamp: new Date(t.updatedAt || t.createdAt || 0).getTime(),
        icon: <CheckCircle size={18} className="text-primary" />,
        title: (
          <span>
            Task <span className="text-accent font-medium">&ldquo;{t.title}&rdquo;</span>
          </span>
        ),
        subtitle: `${new Date(t.updatedAt || t.createdAt || Date.now()).toLocaleDateString('en-IN')} • Status: ${t.status || 'todo'}`,
        badge: t.status === 'completed' ? 'Completed' : t.status === 'in-progress' ? 'In Progress' : 'To Do',
        content: (
          <div className="space-y-2">
            <p className="text-gray-300">
              {t.description || 'No additional task description provided.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
              <span>Assigned To: {t.assignedTo?.name || 'Team Member'}</span>
              <span>Priority: {t.priority || 'medium'}</span>
            </div>
          </div>
        ),
      });
    });

    tickets.slice(0, 3).forEach((tkt) => {
      items.push({
        id: `ticket-${tkt._id}`,
        timestamp: new Date(tkt.updatedAt || tkt.createdAt || 0).getTime(),
        icon: <TicketIcon size={18} className="text-primary" />,
        title: (
          <span>
            Support Ticket <span className="text-accent font-medium">{tkt.ticketNumber}</span> &mdash; {tkt.title}
          </span>
        ),
        subtitle: `${new Date(tkt.createdAt || Date.now()).toLocaleDateString('en-IN')} • ${tkt.issuePage || 'General'}`,
        badge: tkt.status || 'Open',
        content: (
          <div className="space-y-2">
            <p className="text-gray-300">{tkt.description}</p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
              <span>Raised By: {tkt.raisedBy?.name || 'User'}</span>
              <span>Type: {tkt.issueType}</span>
            </div>
          </div>
        ),
      });
    });

    projects.slice(0, 3).forEach((proj) => {
      items.push({
        id: `proj-${proj._id}`,
        timestamp: new Date(proj.updatedAt || proj.createdAt || 0).getTime(),
        icon: <Layers size={18} className="text-primary" />,
        title: (
          <span>
            Project <span className="text-accent font-medium">&ldquo;{proj.projectName}&rdquo;</span>
          </span>
        ),
        subtitle: `${proj.client?.companyName || 'Client'} • Stage: ${proj.stage}`,
        badge: proj.stage,
        content: (
          <div className="space-y-2">
            <p className="text-gray-300">
              Budget: ₹{Number(proj.budget || 0).toLocaleString('en-IN')} &bull; Paid: ₹{Number(proj.paidAmount || 0).toLocaleString('en-IN')}
            </p>
          </div>
        ),
      });
    });

    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6);
  }, [tasks, tickets, projects]);

  // Toggle real task status in MongoDB
  const toggleTask = async (task) => {
    const isCompleted = task.status === 'completed';
    const nextStatus = isCompleted ? 'todo' : 'completed';

    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, status: nextStatus } : t))
    );

    try {
      await api.put(`/tasks/${task._id}/status`, { status: nextStatus });
    } catch (err) {
      console.error('Failed to update task status:', err);
      // Rollback on failure
      setTasks((prev) =>
        prev.map((t) => (t._id === task._id ? { ...t, status: task.status } : t))
      );
    }
  };

  return (
    <div className="text-white max-w-7xl mx-auto space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-1">
            Welcome back, {user?.name ? user.name.split(' ')[0] : 'User'}
          </h1>
          <p className="text-sm sm:text-base text-gray-400">
            Live operational overview from your JM Creations database.
          </p>
        </div>
        <GlassCard
          interactive={false}
          className="text-xs sm:text-sm text-gray-300 px-3.5 sm:px-4 py-2 !rounded-xl self-start sm:self-auto"
        >
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </GlassCard>
      </div>

      {/* Metric Stat Cards wrapped in GlassCard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {stats.map((stat, i) => (
          <GlassCard key={i} className="p-5 sm:p-6 group cursor-default">
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-background/80 rounded-xl text-primary group-hover:bg-primary/10 transition-colors border border-white/5 shadow-inner">
                {stat.icon}
              </div>
            </div>
            <h3 className="text-gray-400 text-sm mb-1 font-medium">{stat.label}</h3>
            <p className="text-2xl font-bold text-white mb-2 tracking-tight">
              {loading ? '...' : stat.value}
            </p>
            <p
              className={`text-xs flex items-center gap-1 font-semibold ${
                stat.positive ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {stat.positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
              {stat.trend}
            </p>
          </GlassCard>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recent Activity from DB */}
        <GlassCard className="lg:col-span-2 p-5 sm:p-6" interactive={false}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-white">
              <Activity size={20} className="text-accent" /> Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('/inbox')}
              className="text-sm text-primary hover:underline font-medium cursor-pointer"
            >
              View All
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-gray-400">
              <Loader2 size={18} className="animate-spin text-primary" />
              Loading activity...
            </div>
          ) : recentActivityItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400 border border-dashed border-border rounded-xl">
              No recent tasks, tickets, or project updates found in the database yet.
            </div>
          ) : (
            <SmoothAccordion
              items={recentActivityItems}
              defaultOpenId={recentActivityItems[0]?.id}
            />
          )}
        </GlassCard>

        {/* Right Column: Live Tasks from DB */}
        <GlassCard className="p-5 sm:p-6" interactive={false}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-white">My Tasks</h2>
            <button
              type="button"
              onClick={() => navigate('/todo')}
              className="text-gray-400 hover:text-white cursor-pointer"
              title="Open Personal ToDo"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-gray-400">
              <Loader2 size={16} className="animate-spin text-primary" />
              Loading tasks...
            </div>
          ) : tasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400 border border-dashed border-border rounded-xl">
              No tasks in your workspace yet.
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.slice(0, 6).map((task) => {
                const isDone = task.status === 'completed';
                return (
                  <div
                    key={task._id}
                    onClick={() => toggleTask(task)}
                    className={`
                      flex items-center gap-3 p-3.5 rounded-xl border border-white/5 bg-background/50
                      hover:border-primary/40 hover:bg-background/80 cursor-pointer transition-all duration-200
                      ${isDone ? 'opacity-60' : ''}
                    `}
                  >
                    <div
                      className={`
                        w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors
                        ${
                          isDone
                            ? 'bg-primary border-primary text-background'
                            : 'border-gray-500 hover:border-primary'
                        }
                      `}
                    >
                      {isDone && <Check size={14} strokeWidth={3} />}
                    </div>
                    <span
                      className={`text-sm truncate ${
                        isDone ? 'line-through text-gray-500' : 'text-gray-200'
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('/todo')}
            className="w-full mt-5 bg-background/60 border border-white/10 py-2.5 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:border-primary/50 hover:bg-primary/5 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus size={16} /> Manage Tasks
          </button>
        </GlassCard>
      </div>
    </div>
  );
};

export default Overview;
