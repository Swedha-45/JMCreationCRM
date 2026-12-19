import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  Search,
  Clock,
  Briefcase,
  AlertCircle,
  RefreshCw,
  Loader2,
  CheckSquare,
  IndianRupee,
  Layers,
  ExternalLink,
  Ban,
} from 'lucide-react';

const ProjectProgress = () => {
  const { user } = useAuth();
  const isDirector = user?.role === 'director';

  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requests = [
        api.get('/projects').catch(() => ({ data: { data: [] } })),
        api.get('/tasks').catch(() => ({ data: { data: [] } })),
        isDirector
          ? api.get('/clients').catch(() => ({ data: { data: [] } }))
          : Promise.resolve({ data: { data: [] } }),
      ];

      const [projectsRes, tasksRes, clientsRes] = await Promise.all(requests);

      setProjects(projectsRes.data?.data || []);
      setTasks(
        tasksRes.data?.data || (Array.isArray(tasksRes.data) ? tasksRes.data : [])
      );
      setClients(clientsRes.data?.data || []);
    } catch (err) {
      console.error('Failed to load project progress data:', err);
      setError(err.response?.data?.message || 'Failed to fetch project progress data.');
    } finally {
      setLoading(false);
    }
  }, [isDirector]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // 1. Unified list linking Tracked Lifecycle Projects (/api/projects) + Client Service Orders (/api/clients)
  const unifiedProjects = useMemo(() => {
    const items = [];

    // A. Lifecycle Projects from Project Tracking
    projects.forEach((proj) => {
      const team = Array.isArray(proj.assignedTeam) ? proj.assignedTeam : [];
      const stage = proj.stage || 'Development';
      const normalizedStatus =
        stage === 'Completed'
          ? 'Completed'
          : stage === 'Cancelled'
          ? 'Cancelled'
          : 'Active';

      items.push({
        uid: `proj-${proj._id}`,
        projectId: proj._id,
        source: 'Project Tracking',
        title: proj.projectName,
        companyName: proj.client?.companyName || 'Client',
        clientId: proj.client?._id || proj.client,
        division: proj.client?.division || 'JM Creations',
        stage,
        normalizedStatus,
        teamMembers: team,
        leadName: team.length > 0 ? team.map((m) => m.name).join(', ') : 'Unassigned',
        leadInitial: team[0]?.name ? team[0].name.charAt(0).toUpperCase() : 'U',
        agreedPrice: Number(proj.budget) || 0,
        paidAmount: Number(proj.paidAmount) || 0,
        deadline: proj.deadline,
        cancellationReason: proj.cancellationReason || '',
        cancelledAt: proj.cancelledAt || null,
        cancelledBy: proj.cancelledBy || '',
      });
    });

    // B. Client Service Orders from Client Portal
    clients.forEach((client) => {
      const services = Array.isArray(client.services) ? client.services : [];
      services.forEach((service, sIdx) => {
        const status = service.status || 'Active';
        items.push({
          uid: `srv-${client._id}-${service._id || sIdx}`,
          source: 'Client Service',
          serviceId: service._id,
          title: service.serviceName,
          companyName: client.companyName || 'Unknown Company',
          clientId: client._id,
          division: client.division || 'JM Creations',
          stage: status,
          normalizedStatus: status,
          teamMembers: service.personInCharge ? [service.personInCharge] : [],
          leadName: service.personInCharge?.name || 'Unassigned',
          leadInitial: service.personInCharge?.name
            ? service.personInCharge.name.charAt(0).toUpperCase()
            : 'U',
          agreedPrice: Number(service.agreedPrice) || 0,
          paidAmount: Number(service.paidAmount) || 0,
          deadline: service.deadline,
          cancellationReason: service.cancellationReason || '',
          cancelledAt: service.cancelledAt || null,
          cancelledBy: service.cancelledBy || '',
        });
      });
    });

    return items;
  }, [projects, clients]);

  // 2. Helper to compute tasks progress for a project or service
  const getTaskProgress = (item) => {
    const titleLower = (item.title || '').toLowerCase().trim();
    const companyLower = (item.companyName || '').toLowerCase().trim();
    const teamIds = new Set(
      (item.teamMembers || []).map((m) => String(m?._id || m))
    );

    const matchingTasks = tasks.filter((task) => {
      const tTitle = (task.title || '').toLowerCase();
      const tDesc = (task.description || '').toLowerCase();
      const assignedToId = task.assignedTo?._id
        ? String(task.assignedTo._id)
        : String(task.assignedTo || '');

      if (item.projectId && task.project && String(task.project) === String(item.projectId))
        return true;
      if (item.serviceId && task.serviceId && String(task.serviceId) === String(item.serviceId))
        return true;
      if (item.clientId && task.clientId && String(task.clientId) === String(item.clientId))
        return true;
      if (titleLower && (tTitle.includes(titleLower) || tDesc.includes(titleLower)))
        return true;
      if (companyLower && (tTitle.includes(companyLower) || tDesc.includes(companyLower)))
        return true;

      if (assignedToId && teamIds.has(assignedToId)) {
        const words = titleLower.split(' ').filter((w) => w.length > 3);
        if (words.some((w) => tTitle.includes(w) || tDesc.includes(w))) return true;
      }

      return false;
    });

    const total = matchingTasks.length;
    const completed = matchingTasks.filter((t) => t.status === 'completed').length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return { total, completed, pct };
  };

  // 3. Filter items by search term and status tab
  const filteredItems = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return unifiedProjects.filter((item) => {
      const matchesSearch =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.companyName?.toLowerCase().includes(q) ||
        item.leadName?.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'All') return true;
      return item.normalizedStatus.toLowerCase() === statusFilter.toLowerCase();
    });
  }, [unifiedProjects, searchTerm, statusFilter]);

  // Status counts for badge tabs
  const counts = useMemo(() => {
    const all = unifiedProjects.length;
    const active = unifiedProjects.filter((s) => s.normalizedStatus === 'Active').length;
    const completed = unifiedProjects.filter((s) => s.normalizedStatus === 'Completed').length;
    const onHold = unifiedProjects.filter((s) => s.normalizedStatus === 'On Hold').length;
    const cancelled = unifiedProjects.filter((s) => s.normalizedStatus === 'Cancelled').length;
    return { all, active, completed, onHold, cancelled };
  }, [unifiedProjects]);

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 bg-surface border border-border rounded-2xl shadow-xl">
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
            Synced live with Project Tracking lifecycle stages, Client service orders, financial collection, and cancellation logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/project-tracking"
            className="px-4 py-2.5 bg-primary/15 hover:bg-primary/25 border border-primary/35 text-primary rounded-xl transition-colors flex items-center gap-2 text-xs font-semibold"
          >
            <ExternalLink size={15} />
            <span>Open Project Tracking</span>
          </Link>

          <button
            onClick={fetchData}
            title="Refresh Projects"
            className="p-2.5 bg-background hover:bg-white/5 border border-border text-gray-400 hover:text-white rounded-xl transition-colors shrink-0 flex items-center gap-2 text-xs font-medium cursor-pointer"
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
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 shrink-0 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search by client, project, or assignee..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-surface border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
          />
        </div>

        {/* Filter Toggle Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
          {[
            { id: 'All', label: `All (${counts.all})` },
            { id: 'Active', label: `Active (${counts.active})` },
            { id: 'Completed', label: `Completed (${counts.completed})` },
            { id: 'On Hold', label: `On Hold (${counts.onHold})` },
            { id: 'Cancelled', label: `Cancelled (${counts.cancelled})` },
          ].map((tab) => {
            const isSelected = statusFilter.toLowerCase() === tab.id.toLowerCase();
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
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

      {/* Grid of Project Cards */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[45vh] gap-3 text-gray-400">
          <Loader2 className="w-8 h-8 animate-spin text-primary shrink-0" />
          <p className="text-sm">Loading project progress...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-12 text-center bg-surface border border-border rounded-2xl text-gray-500 text-sm italic">
          <Briefcase className="w-10 h-10 mb-2 opacity-30 text-primary mx-auto" />
          No tracked projects or client services found matching your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => {
            const agreed = item.agreedPrice;
            const paid = item.paidAmount;
            const finPct = agreed > 0 ? Math.min(100, Math.round((paid / agreed) * 100)) : 0;
            const { total: taskTotal, completed: taskCompleted, pct: taskPct } =
              getTaskProgress(item);

            const status = item.normalizedStatus;
            const badgeClass =
              status === 'Completed'
                ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                : status === 'On Hold'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                : status === 'Cancelled'
                ? 'bg-rose-500/10 text-rose-400 border-rose-500/25'
                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';

            return (
              <div
                key={item.uid}
                className={`bg-surface border rounded-2xl p-6 shadow-xl transition-all flex flex-col justify-between space-y-5 ${
                  status === 'Cancelled'
                    ? 'border-rose-500/35 hover:border-rose-500/60'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 block mb-1">
                        {item.source} {item.source === 'Project Tracking' ? `• Stage: ${item.stage}` : ''}
                      </span>
                      <h3 className="font-bold text-white text-base leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full font-semibold uppercase tracking-wider border shrink-0 ${badgeClass}`}
                    >
                      {item.stage}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-primary font-medium mt-1.5">
                    <Building2 size={14} className="shrink-0" />
                    <span className="truncate">{item.companyName}</span>
                  </div>
                </div>

                {/* Cancellation Reason Log (if Cancelled) */}
                {status === 'Cancelled' && item.cancellationReason && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-100 space-y-1">
                    <div className="font-semibold text-rose-400 flex items-center gap-1.5">
                      <Ban size={13} />
                      Cancelled ({item.cancelledBy || 'Client'})
                    </div>
                    <p className="leading-relaxed">
                      <strong>Reason:</strong> {item.cancellationReason}
                    </p>
                  </div>
                )}

                {/* Team & Deadline */}
                <div className="py-3 px-3.5 bg-background/60 border border-border/60 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-[10px] shrink-0">
                        {item.leadInitial}
                      </div>
                      <span className="text-gray-400 truncate">
                        Assigned: <strong className="text-white font-semibold">{item.leadName}</strong>
                      </span>
                    </div>
                  </div>

                  {item.deadline && (
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-400 pt-1 border-t border-border/40">
                      <Clock size={12} className="text-primary shrink-0" />
                      <span>
                        Deadline:{' '}
                        {new Date(item.deadline).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  )}
                </div>

                {/* Progress Bars (Financials & Tasks) */}
                <div className="space-y-4 pt-2">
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
