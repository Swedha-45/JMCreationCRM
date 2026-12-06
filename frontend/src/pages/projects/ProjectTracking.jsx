import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Layers,
  Plus,
  Search,
  RefreshCw,
  Building2,
  Calendar,
  IndianRupee,
  CheckCircle2,
  Rocket,
  Code2,
  FlaskConical,
  X,
  Loader2,
  AlertCircle,
  Users,
  Check,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { LIQUID_EASE } from '../../utils/motion';

const STAGES = ['Development', 'Testing', 'Deployment', 'Completed'];
const STEPPER_STAGES = ['Development', 'Testing', 'Deployment', 'Completed'];

const STAGE_META = {
  Development: {
    icon: Code2,
    badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  },
  Testing: {
    icon: FlaskConical,
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
  Deployment: {
    icon: Rocket,
    badge: 'bg-primary/15 text-primary border-primary/40',
  },
  Completed: {
    icon: CheckCircle2,
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
};

const DIVISION_BADGE_STYLES = {
  'JM Creations': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  'Jina Groups': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDate = (value) => {
  if (!value) return 'No deadline';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const ProjectTracking = () => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const isDirector = user?.role === 'director';

  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState('All');

  // Updating Stage State
  const [updatingStageId, setUpdatingStageId] = useState(null);

  // Create Project Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [form, setForm] = useState({
    projectName: '',
    client: '',
    stage: 'Development',
    assignedTeam: [],
    budget: '',
    paidAmount: '0',
    deadline: '',
  });

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const projectsPromise = api.get('/projects');
      const clientsPromise = isDirector
        ? api.get('/clients').catch(() => ({ data: { data: [] } }))
        : Promise.resolve({ data: { data: [] } });
      const usersPromise = isDirector
        ? api.get('/users').catch(() => ({ data: { data: [] } }))
        : Promise.resolve({ data: { data: [] } });

      const [projRes, clientsRes, usersRes] = await Promise.all([
        projectsPromise,
        clientsPromise,
        usersPromise,
      ]);

      setProjects(projRes.data?.data || []);
      setClients(clientsRes.data?.data || []);
      const allUsers = usersRes.data?.data || [];
      setTeamUsers(
        allUsers.filter((u) => ['intern', 'employee', 'director'].includes(u.role))
      );
    } catch (err) {
      console.error('Failed to load project tracking data:', err);
      setError(err.response?.data?.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, [isDirector]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Filtered projects
  const filteredProjects = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return projects.filter((proj) => {
      if (stageFilter !== 'All' && proj.stage !== stageFilter) return false;
      if (!q) return true;
      const projName = (proj.projectName || '').toLowerCase();
      const clientName = (proj.client?.companyName || '').toLowerCase();
      return projName.includes(q) || clientName.includes(q);
    });
  }, [projects, searchTerm, stageFilter]);

  // Handle stage update (Director only)
  const handleStageChange = async (projectId, newStage) => {
    if (!isDirector) return;
    setUpdatingStageId(projectId);
    try {
      const res = await api.put(`/projects/${projectId}/stage`, { stage: newStage });
      const updated = res.data?.data;
      setProjects((prev) =>
        prev.map((p) => (p._id === projectId ? updated || { ...p, stage: newStage } : p))
      );
    } catch (err) {
      console.error('Failed to update project stage:', err);
      alert(err.response?.data?.message || 'Could not update project stage.');
    } finally {
      setUpdatingStageId(null);
    }
  };

  // Toggle member in Create Project Modal
  const toggleTeamMember = (memberId) => {
    setForm((prev) => {
      const exists = prev.assignedTeam.includes(memberId);
      return {
        ...prev,
        assignedTeam: exists
          ? prev.assignedTeam.filter((id) => id !== memberId)
          : [...prev.assignedTeam, memberId],
      };
    });
  };

  // Submit Create Project
  const handleCreateProject = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!form.projectName.trim()) {
      setCreateError('Project name is required.');
      return;
    }
    if (!form.client) {
      setCreateError('Please select a client.');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        projectName: form.projectName.trim(),
        client: form.client,
        stage: form.stage,
        assignedTeam: form.assignedTeam,
        budget: Number(form.budget) || 0,
        paidAmount: Number(form.paidAmount) || 0,
        deadline: form.deadline || undefined,
      };

      const res = await api.post('/projects', payload);
      if (res.data?.data) {
        setProjects((prev) => [res.data.data, ...prev]);
      }
      setIsCreateOpen(false);
      setForm({
        projectName: '',
        client: '',
        stage: 'Development',
        assignedTeam: [],
        budget: '',
        paidAmount: '0',
        deadline: '',
      });
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LIQUID_EASE }}
      className="text-white max-w-7xl mx-auto space-y-6 pb-12"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Layers className="text-primary" size={28} />
            Project Tracking
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Monitor end-to-end delivery lifecycle, team assignments, and budget collection across clients.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchAllData}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-400 hover:text-white transition-colors cursor-pointer"
            title="Refresh Projects"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>

          {isDirector && (
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setIsCreateOpen(true);
              }}
              className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl flex items-center gap-2 text-sm shadow-lg shadow-primary/20 transition-all cursor-pointer"
            >
              <Plus size={18} />
              Create Project
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        {/* Search */}
        <div className="relative w-full lg:w-80">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search project or client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
          />
        </div>

        {/* Stage Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {['All', ...STAGES].map((stage) => {
            const isActive = stageFilter === stage;
            const count =
              stage === 'All'
                ? projects.length
                : projects.filter((p) => p.stage === stage).length;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary/15 text-primary border border-primary/40'
                    : 'bg-surface border border-border text-gray-400 hover:text-white'
                }`}
              >
                <span>{stage}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-background text-[11px] text-gray-300">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-surface border border-border rounded-2xl p-6 h-72 animate-pulse"
            />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-12 text-center">
          <Layers size={40} className="mx-auto text-gray-600 mb-3" />
          <h3 className="text-lg font-semibold text-white">No Projects Found</h3>
          <p className="text-sm text-gray-400 mt-1">
            {projects.length === 0
              ? 'Get started by creating your first client delivery project.'
              : 'Try clearing your search or switching the stage filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredProjects.map((project, index) => {
            const currentStageIndex = Math.max(0, STEPPER_STAGES.indexOf(project.stage));
            const budget = Number(project.budget) || 0;
            const paid = Number(project.paidAmount) || 0;
            const progressPct =
              budget > 0 ? Math.min(100, Math.round((paid / budget) * 100)) : 0;
            const team = Array.isArray(project.assignedTeam) ? project.assignedTeam : [];
            const clientDivision = project.client?.division || 'JM Creations';
            const divisionClass =
              DIVISION_BADGE_STYLES[clientDivision] || DIVISION_BADGE_STYLES['JM Creations'];
            const StageMeta = STAGE_META[project.stage] || STAGE_META.Development;
            const StageIcon = StageMeta.icon;
            const isUpdating = updatingStageId === project._id;

            return (
              <motion.div
                key={project._id}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.35,
                  delay: shouldReduceMotion ? 0 : Math.min(index * 0.04, 0.24),
                  ease: LIQUID_EASE,
                }}
                className="bg-surface border border-border rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-primary/40 transition-colors shadow-lg"
              >
                {/* Card Top: Project & Client Info */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-white truncate">
                        {project.projectName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="inline-flex items-center gap-1.5 text-xs text-gray-300 font-medium">
                          <Building2 size={13} className="text-primary shrink-0" />
                          <span className="truncate">
                            {project.client?.companyName || 'Client'}
                          </span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${divisionClass}`}
                        >
                          {clientDivision}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${StageMeta.badge}`}
                    >
                      <StageIcon size={12} />
                      {project.stage}
                    </span>
                  </div>

                  {/* Lifecycle Stepper (Development -> Testing -> Deployment -> Completed) */}
                  <div className="pt-2 pb-1">
                    <div className="flex items-center justify-between relative">
                      {STEPPER_STAGES.map((step, sIdx) => {
                        const isCurrent = project.stage === step;
                        const isPassed = sIdx < currentStageIndex;
                        const labelShort =
                          step === 'Development'
                            ? 'Dev'
                            : step === 'Deployment'
                            ? 'Deploy'
                            : step;

                        return (
                          <div
                            key={step}
                            className="flex-1 flex flex-col items-center relative z-10"
                          >
                            {/* Connector line to next step */}
                            {sIdx < STEPPER_STAGES.length - 1 && (
                              <div
                                className={`absolute top-2.5 left-1/2 w-full h-[2px] -z-10 ${
                                  sIdx < currentStageIndex
                                    ? 'bg-emerald-500/70'
                                    : 'bg-border'
                                }`}
                              />
                            )}

                            {/* Step Dot */}
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center border-2 transition-colors ${
                                isCurrent
                                  ? 'bg-primary/20 border-primary text-primary shadow-[0_0_10px_rgba(14,165,233,0.5)]'
                                  : isPassed
                                  ? 'bg-emerald-500 border-emerald-500 text-background'
                                  : 'bg-background border-border text-gray-600'
                              }`}
                            >
                              {isPassed ? (
                                <Check size={11} strokeWidth={3} />
                              ) : (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isCurrent ? 'bg-primary' : 'bg-gray-600'
                                  }`}
                                />
                              )}
                            </div>

                            {/* Step Label */}
                            <span
                              title={step}
                              className={`mt-1.5 text-[11px] font-semibold ${
                                isCurrent
                                  ? 'text-primary'
                                  : isPassed
                                  ? 'text-emerald-400'
                                  : 'text-gray-500'
                              }`}
                            >
                              {labelShort}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Middle: Team Avatars & Deadline */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/70">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1.5">
                      Assigned Team
                    </p>
                    {team.length === 0 ? (
                      <span className="text-xs text-gray-500 italic">No members assigned</span>
                    ) : (
                      <div className="flex items-center -space-x-2">
                        {team.slice(0, 5).map((member) => (
                          <div
                            key={member._id || member.name}
                            title={`${member.name} (${member.role || 'member'})`}
                            className="w-8 h-8 rounded-full bg-background border-2 border-surface text-primary font-bold text-xs flex items-center justify-center shadow-sm hover:z-10 hover:border-primary transition-colors"
                          >
                            {getInitials(member.name)}
                          </div>
                        ))}
                        {team.length > 5 && (
                          <div className="w-8 h-8 rounded-full bg-background border-2 border-surface text-gray-300 font-semibold text-[11px] flex items-center justify-center">
                            +{team.length - 5}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold mb-1.5">
                      Deadline
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-300">
                      <Calendar size={13} className="text-primary shrink-0" />
                      {formatDate(project.deadline)}
                    </span>
                  </div>
                </div>

                {/* Financials Progress Bar (Paid / Budget) */}
                <div className="bg-background/70 border border-border rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 flex items-center gap-1 font-medium">
                      <IndianRupee size={13} className="text-primary" />
                      Financials
                    </span>
                    <span className="font-mono text-white font-semibold">
                      ₹{paid.toLocaleString('en-IN')}{' '}
                      <span className="text-gray-500 font-normal">
                        / ₹{budget.toLocaleString('en-IN')}
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-border/50">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        progressPct >= 100 ? 'bg-emerald-500' : 'bg-primary'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-gray-500">
                    <span>{progressPct}% Collected</span>
                    <span>
                      Due: ₹{Math.max(0, budget - paid).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Footer: Stage Dropdown (Director Only) */}
                {isDirector && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <label
                      htmlFor={`stage-${project._id}`}
                      className="text-xs font-medium text-gray-400"
                    >
                      Lifecycle Stage:
                    </label>
                    <div className="relative flex items-center gap-2">
                      {isUpdating && (
                        <Loader2 size={14} className="animate-spin text-primary" />
                      )}
                      <select
                        id={`stage-${project._id}`}
                        value={project.stage}
                        disabled={isUpdating}
                        onChange={(e) => handleStageChange(project._id, e.target.value)}
                        className="px-3 py-1.5 bg-background border border-border rounded-lg text-xs font-semibold text-white focus:outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                      >
                        {STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal (Director Only) */}
      <AnimatePresence>
        {isCreateOpen && isDirector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsCreateOpen(false)}
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Layers size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Create New Project</h2>
                    <p className="text-xs text-gray-400">
                      Assign client, delivery team, budget, and initial lifecycle stage
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Form */}
              <form
                onSubmit={handleCreateProject}
                className="flex-1 overflow-y-auto p-6 space-y-5"
              >
                {createError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{createError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Project Name */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Project Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.projectName}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, projectName: e.target.value }))
                      }
                      placeholder="e.g. Corporate Event Microsite & CRM Integration"
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
                    />
                  </div>

                  {/* Client Select */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Client <span className="text-red-400">*</span>
                    </label>
                    <select
                      required
                      value={form.client}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, client: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    >
                      <option value="">-- Select Client --</option>
                      {clients.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.companyName} ({c.division || 'JM Creations'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Initial Stage */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Initial Stage
                    </label>
                    <select
                      value={form.stage}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, stage: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Budget */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Total Budget (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.budget}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, budget: e.target.value }))
                      }
                      placeholder="e.g. 120000"
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
                    />
                  </div>

                  {/* Paid Amount */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Paid Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.paidAmount}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, paidAmount: e.target.value }))
                      }
                      placeholder="e.g. 40000"
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
                    />
                  </div>

                  {/* Deadline */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Target Deadline
                    </label>
                    <input
                      type="date"
                      value={form.deadline}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, deadline: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    />
                  </div>
                </div>

                {/* Assigned Team Selection */}
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-2 flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    Assign Team Members ({form.assignedTeam.length} selected)
                  </label>
                  {teamUsers.length === 0 ? (
                    <p className="text-xs text-gray-500">No team members available.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-1">
                      {teamUsers.map((member) => {
                        const selected = form.assignedTeam.includes(member._id);
                        return (
                          <button
                            key={member._id}
                            type="button"
                            onClick={() => toggleTeamMember(member._id)}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'bg-primary/15 border-primary text-white'
                                : 'bg-background border-border text-gray-300 hover:border-primary/40'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-full bg-surface border border-border text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
                                {getInitials(member.name)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{member.name}</p>
                                <p className="text-[10px] text-gray-400 capitalize">
                                  {member.role}
                                </p>
                              </div>
                            </div>
                            {selected && (
                              <Check size={14} className="text-primary shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {creating ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Plus size={16} />
                        Create Project
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ProjectTracking;
