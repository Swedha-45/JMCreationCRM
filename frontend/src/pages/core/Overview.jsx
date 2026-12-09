import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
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
} from 'lucide-react';
import GlassCard from '../../components/GlassCard';
import SmoothAccordion from '../../components/SmoothAccordion';

const Overview = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([
    { id: 1, title: 'Review Website Mockup', completed: false },
    { id: 2, title: 'Call Client ABC Corp', completed: false },
    { id: 3, title: 'Update Invoice #1042', completed: true },
  ]);

  // Metric stats
  const stats = [
    {
      label: 'Active Clients',
      value: '12',
      icon: <Briefcase size={20} />,
      trend: '+2 this month',
      positive: true,
    },
    {
      label: 'Tasks Completed',
      value: '84%',
      icon: <CheckCircle size={20} />,
      trend: '+12% from last week',
      positive: true,
    },
    {
      label: 'Pending Invoices',
      value: '₹ 45,000',
      icon: <Clock size={20} />,
      trend: '-₹10,000',
      positive: false,
    },
    {
      label: 'Team Members',
      value: '8',
      icon: <Users size={20} />,
      trend: 'All active',
      positive: true,
    },
  ];

  // Accordion Recent Activity Items
  const recentActivityItems = [
    {
      id: 'act-1',
      icon: <CheckCircle size={18} className="text-primary" />,
      title: (
        <span>
          <strong className="text-white font-semibold">Nirmal</strong> completed the task{' '}
          <span className="text-accent font-medium">"Design Homepage"</span>
        </span>
      ),
      subtitle: '2 hours ago • Project: JM Redesign',
      badge: 'Completed',
      content: (
        <div className="space-y-2.5">
          <p className="text-gray-300">
            Final high-fidelity Figma mockups approved by client stakeholders. Responsive components,
            color tokens, and assets exported to the UI design library.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
            <span>Owner: Nirmal Kumar</span>
            <span>Reviewer: Director</span>
            <span className="text-primary font-medium cursor-pointer hover:underline">
              View Design Artifacts →
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'act-2',
      icon: <CheckCircle size={18} className="text-primary" />,
      title: (
        <span>
          <strong className="text-white font-semibold">Sarah</strong> updated milestone in{' '}
          <span className="text-accent font-medium">"CRM Mobile Flow"</span>
        </span>
      ),
      subtitle: '4 hours ago • Project: Client Portal',
      badge: 'In Review',
      content: (
        <div className="space-y-2.5">
          <p className="text-gray-300">
            Push notifications, deep-linking, and token refreshing verified across Android & iOS builds.
            Currently pending final client acceptance testing.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
            <span>Branch: feature/mobile-flow</span>
            <span>Build: #342</span>
            <span className="text-primary font-medium cursor-pointer hover:underline">
              Inspect Pull Request →
            </span>
          </div>
        </div>
      ),
    },
    {
      id: 'act-3',
      icon: <CheckCircle size={18} className="text-primary" />,
      title: (
        <span>
          <strong className="text-white font-semibold">Alex</strong> resolved ticket{' '}
          <span className="text-accent font-medium">"#TKT-1082"</span>
        </span>
      ),
      subtitle: 'Yesterday • Support Ticket System',
      badge: 'Resolved',
      content: (
        <div className="space-y-2.5">
          <p className="text-gray-300">
            Resolved role-permission routing for interns and employees. Verified Socket.io signaling
            heartbeat reconnects gracefully after network dropouts.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
            <span>Ticket: #TKT-1082</span>
            <span>Resolution: Merged to Main</span>
            <span className="text-primary font-medium cursor-pointer hover:underline">
              Open Resolution Report →
            </span>
          </div>
        </div>
      ),
    },
  ];

  const toggleTask = (id) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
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
            Here is what is happening across your projects today.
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
            <p className="text-2xl font-bold text-white mb-2 tracking-tight">{stat.value}</p>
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
        {/* Left Column: Recent Activity with SmoothAccordion */}
        <GlassCard className="lg:col-span-2 p-6" interactive={false}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-white">
              <Activity size={20} className="text-accent" /> Recent Activity
            </h2>
            <button className="text-sm text-primary hover:underline font-medium cursor-pointer">
              View All
            </button>
          </div>

          <SmoothAccordion
            items={recentActivityItems}
            defaultOpenId="act-1"
          />
        </GlassCard>

        {/* Right Column: Quick Tasks */}
        <GlassCard className="p-6" interactive={false}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-white">My Tasks</h2>
            <ChevronRight size={20} className="text-gray-400" />
          </div>

          <div className="space-y-3">
            {tasks.map((task) => (
              <div
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className={`
                  flex items-center gap-3 p-3.5 rounded-xl border border-white/5 bg-background/50
                  hover:border-primary/40 hover:bg-background/80 cursor-pointer transition-all duration-200
                  ${task.completed ? 'opacity-60' : ''}
                `}
              >
                <div
                  className={`
                    w-5 h-5 rounded-md border flex items-center justify-center transition-colors
                    ${
                      task.completed
                        ? 'bg-primary border-primary text-background'
                        : 'border-gray-500 hover:border-primary'
                    }
                  `}
                >
                  {task.completed && <Check size={14} strokeWidth={3} />}
                </div>
                <span
                  className={`text-sm ${
                    task.completed
                      ? 'line-through text-gray-500'
                      : 'text-gray-200'
                  }`}
                >
                  {task.title}
                </span>
              </div>
            ))}
          </div>

          <button className="w-full mt-5 bg-background/60 border border-white/10 py-2.5 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:border-primary/50 hover:bg-primary/5 transition-all flex items-center justify-center gap-2 cursor-pointer">
            <Plus size={16} /> Add New Task
          </button>
        </GlassCard>
      </div>
    </div>
  );
};

export default Overview;
