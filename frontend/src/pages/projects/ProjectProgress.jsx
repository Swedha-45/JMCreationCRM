import { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import {
  Building2,
  User,
  Search,
  CheckCircle2,
  Clock,
  Briefcase,
  AlertCircle,
  RefreshCw,
  Loader2,
  CheckSquare,
  IndianRupee,
  Layers
} from 'lucide-react';

const ProjectProgress = () => {
  const [clients, setClients] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [clientsRes, tasksRes] = await Promise.all([
        api.get('/clients'),
        api.get('/tasks')
      ]);

      setClients(clientsRes.data?.data || []);
      setTasks(tasksRes.data?.data || (Array.isArray(tasksRes.data) ? tasksRes.data : []));
    } catch (err) {
      console.error('Failed to load project progress data:', err);
      setError(err.response?.data?.message || 'Failed to fetch project progress data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 1. Flatten all services across all clients into a single array
  const allServices = useMemo(() => {
    const list = [];
    clients.forEach((client) => {
      const services = Array.isArray(client.services) ? client.services : [];
      services.forEach((service) => {
        list.push({
          ...service,
          clientId: client._id,
          companyName: client.companyName || 'Unknown Company',
          clientContact: client.contactPerson,
          clientEmail: client.email,
        });
      });
    });
    return list;
  }, [clients]);

  // 2. Helper to compute tasks progress for a specific service
  const getServiceTaskProgress = (service) => {
    const serviceName = (service.serviceName || '').toLowerCase().trim();
    const companyName = (service.companyName || '').toLowerCase().trim();
    const internId = service.personInCharge?._id
      ? String(service.personInCharge._id)
      : typeof service.personInCharge === 'string'
      ? service.personInCharge
      : null;

    // Filter tasks that match this service
    const matchingTasks = tasks.filter((task) => {
      const title = (task.title || '').toLowerCase();
      const desc = (task.description || '').toLowerCase();
      const assignedToId = task.assignedTo?._id
        ? String(task.assignedTo._id)
        : String(task.assignedTo || '');

      // Direct ID check if task stores serviceId or clientId
      if (task.serviceId && String(task.serviceId) === String(service._id)) return true;
      if (task.clientId && String(task.clientId) === String(service.clientId)) return true;

      // Name matching in title or description
      if (serviceName && (title.includes(serviceName) || desc.includes(serviceName))) return true;
      if (companyName && (title.includes(companyName) || desc.includes(companyName))) return true;

      // Fallback: Assigned to the same intern and has matching keywords
      if (internId && assignedToId === internId) {
        const words = serviceName.split(' ').filter((w) => w.length > 3);
        if (words.some((w) => title.includes(w) || desc.includes(w))) return true;
      }

      return false;
    });

    const total = matchingTasks.length;
    const completed = matchingTasks.filter((t) => t.status === 'completed').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, pct };
  };

  // 3. Filter services by search term and status tab
  const filteredServices = useMemo(() => {
    return allServices.filter((service) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        service.serviceName?.toLowerCase().includes(q) ||
        service.companyName?.toLowerCase().includes(q) ||
        service.personInCharge?.name?.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (statusFilter === 'All') return true;
      return (service.status || 'Active').toLowerCase() === statusFilter.toLowerCase();
    });
  }, [allServices, searchTerm, statusFilter]);

  // Status counts for badge tabs
  const counts = useMemo(() => {
    const all = allServices.length;
    const active = allServices.filter((s) => (s.status || 'Active').toLowerCase() === 'active').length;
    const completed = allServices.filter((s) => s.status?.toLowerCase() === 'completed').length;
    const onHold = allServices.filter((s) => s.status?.toLowerCase() === 'on hold').length;
    return { all, active, completed, onHold };
  }, [allServices]);

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-surface border border-border rounded-2xl shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
              <Layers size={13} className="shrink-0" /> Executive Dashboard
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            Project Progress
          </h1>
          <p className="text-gray-400 text-xs md:text-sm mt-0.5">
            Real-time status, financial fulfillment, and task execution across all client services.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchData}
            title="Refresh Projects"
            className="p-2.5 bg-background hover:bg-white/5 border border-border text-gray-400 hover:text-white rounded-xl transition-colors shrink-0 flex items-center gap-2 text-xs font-medium"
          >
            <RefreshCw size={16} className={`shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" /> {error}
        </div>
      )}

      {/* Search and Status Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Search Bar */}
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 shrink-0 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by client or service name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-surface border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
          />
        </div>

        {/* Filter Toggle Buttons: All, Active, Completed, On Hold */}
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
          {[
            { id: 'All', label: `All (${counts.all})` },
            { id: 'Active', label: `Active (${counts.active})` },
            { id: 'Completed', label: `Completed (${counts.completed})` },
            { id: 'On Hold', label: `On Hold (${counts.onHold})` }
          ].map((tab) => {
            const isSelected = statusFilter.toLowerCase() === tab.id.toLowerCase();
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-primary text-white shadow-md'
                    : 'bg-surface border border-border text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Project Cards (3 columns on desktop) */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[45vh] gap-3 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-primary shrink-0" />
          <p className="text-sm">Loading project services...</p>
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="p-12 text-center bg-surface border border-border rounded-2xl text-gray-500 text-sm italic">
          <Briefcase className="w-10 h-10 mb-2 opacity-30 text-primary mx-auto" />
          No client services found matching your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service, idx) => {
            const agreed = Number(service.agreedPrice) || 0;
            const paid = Number(service.paidAmount) || 0;
            const finPct = agreed > 0 ? Math.min(100, Math.round((paid / agreed) * 100)) : 0;
            const { total: taskTotal, completed: taskCompleted, pct: taskPct } = getServiceTaskProgress(service);

            const internName = service.personInCharge?.name || 'Unassigned';
            const status = service.status || 'Active';

            // Status Badge Colors: Active (Green), Completed (Blue), On Hold (Amber)
            const badgeClass =
              status === 'Completed'
                ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                : status === 'On Hold'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';

            return (
              <div
                key={service._id || idx}
                className="bg-surface border border-border rounded-2xl p-6 shadow-xl hover:border-primary/40 transition-all flex flex-col justify-between space-y-5"
              >
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold text-white text-base leading-snug line-clamp-2">
                      {service.serviceName}
                    </h3>
                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full font-semibold uppercase tracking-wider border shrink-0 ${badgeClass}`}
                    >
                      {status}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-primary font-medium mt-1.5">
                    <Building2 size={14} className="shrink-0" />
                    <span className="truncate">{service.companyName}</span>
                  </div>
                </div>

                {/* Person In Charge & Deadline */}
                <div className="py-3 px-3.5 bg-background/60 border border-border/60 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-[10px] shrink-0">
                        {internName.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-gray-400 truncate">
                        In Charge: <strong className="text-white font-semibold">{internName}</strong>
                      </span>
                    </div>
                  </div>

                  {service.deadline && (
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400 pt-1 border-t border-border/40">
                      <Clock size={12} className="text-primary shrink-0" />
                      <span>
                        Deadline: {new Date(service.deadline).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                  )}
                </div>

                {/* Progress Bars (Financials & Tasks) */}
                <div className="space-y-4 pt-2">
                  {/* Financials Progress */}
                  <div>
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="text-gray-400 font-medium flex items-center gap-1">
                        <IndianRupee size={12} className="shrink-0 text-emerald-400" /> Financials
                      </span>
                      <span className="text-emerald-400 font-semibold text-xs">
                        ₹{paid.toLocaleString('en-IN')} / ₹{agreed.toLocaleString('en-IN')} ({finPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-background rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                        style={{ width: `${finPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Task Progress (CRITICAL) */}
                  <div>
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="text-gray-400 font-medium flex items-center gap-1">
                        <CheckSquare size={12} className="shrink-0 text-primary" /> Task Progress
                      </span>
                      <span className="text-primary font-semibold text-xs">
                        Tasks: {taskCompleted}/{taskTotal} Completed ({taskPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-background rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${taskPct}%` }}
                      />
                    </div>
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

export default ProjectProgress;
