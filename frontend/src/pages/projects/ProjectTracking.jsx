import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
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
  Pencil,
  UserPlus,
  Ban,
  BarChart2,
  Save,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { LIQUID_EASE } from '../../utils/motion';

const STAGES = ['Planning', 'Development', 'Testing', 'Deployment', 'Completed', 'Cancelled'];
const STEPPER_STAGES = ['Planning', 'Development', 'Testing', 'Deployment', 'Completed'];

const PROJECT_TYPE_OPTIONS = [
  'Web Development',
  'Event Management',
  'Photography',
  'Videography',
  'Video Editing',
  'Photoshop / Graphic Design',
  'Stage & Lighting',
  'Other',
];

const STAGE_META = {
  Planning: {
    icon: Layers,
    badge: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  },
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
  Cancelled: {
    icon: Ban,
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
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

const toDateInputValue = (value) => {
  if (!value) return '';
  try {
    return new Date(value).toISOString().split('T')[0];
  } catch {
    return '';
  }
};

const EMPTY_FORM = {
  projectName: '',
  projectType: 'Other',
  client: '',
  stage: 'Development',
  assignedTeam: [],
  budget: '',
  paidAmount: '0',
  deadline: '',
  cancellationReason: '',
  cancelledBy: 'Client',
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

  // Create / Edit Project Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [savingProject, setSavingProject] = useState(false);
  const [modalError, setModalError] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  // Reassign Team Modal State
  const [reassignProject, setReassignProject] = useState(null);
  const [reassignTeamIds, setReassignTeamIds] = useState([]);
  const [savingReassign, setSavingReassign] = useState(false);

  // Cancel Project Reason Modal State (when changing stage to Cancelled)
  const [cancelModalProject, setCancelModalProject] = useState(null);
  const [cancelReasonText, setCancelReasonText] = useState('');
  const [cancelledBySource, setCancelledBySource] = useState('Client');
  const [cancelModalError, setCancelModalError] = useState('');
  const [savingCancel, setSavingCancel] = useState(false);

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

  // Open Create Modal
  const openCreateModal = () => {
    setEditingProject(null);
    setForm(EMPTY_FORM);
    setModalError('');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (project) => {
    setEditingProject(project);
    setForm({
      projectName: project.projectName || '',
      projectType: project.projectType || 'Other',
      client: project.client?._id || project.client || '',
      stage: project.stage || 'Development',
      assignedTeam: (project.assignedTeam || []).map((m) => m._id || m),
      budget: project.budget !== undefined ? String(project.budget) : '',
      paidAmount: project.paidAmount !== undefined ? String(project.paidAmount) : '0',
      deadline: toDateInputValue(project.deadline),
      cancellationReason: project.cancellationReason || '',
      cancelledBy: project.cancelledBy || 'Client',
    });
    setModalError('');
    setIsModalOpen(true);
  };

  // Open Reassign Modal
  const openReassignModal = (project) => {
    setReassignProject(project);
    setReassignTeamIds((project.assignedTeam || []).map((m) => m._id || m));
  };

  // Handle stage update (Director only) — intercepts 'Cancelled' to require reason
  const handleStageSelect = async (project, newStage) => {
    if (!isDirector || newStage === project.stage) return;

    if (newStage === 'Cancelled') {
      setCancelModalProject(project);
      setCancelReasonText(project.cancellationReason || '');
      setCancelledBySource(project.cancelledBy || 'Client');
      setCancelModalError('');
      return;
    }

    setUpdatingStageId(project._id);
    try {
      const res = await api.put(`/projects/${project._id}/stage`, { stage: newStage });
      const updated = res.data?.data;
      setProjects((prev) =>
        prev.map((p) => (p._id === project._id ? updated || { ...p, stage: newStage } : p))
      );
    } catch (err) {
      console.error('Failed to update project stage:', err);
      alert(err.response?.data?.message || 'Could not update project stage.');
    } finally {
      setUpdatingStageId(null);
    }
  };

  // Submit Cancel Project Reason Modal
  const handleConfirmCancelProject = async (e) => {
    e.preventDefault();
    if (!cancelModalProject) return;
    if (!cancelReasonText.trim()) {
      setCancelModalError('Please enter a cancellation reason for future reference.');
      return;
    }

    setSavingCancel(true);
    setCancelModalError('');
    try {
      const res = await api.put(`/projects/${cancelModalProject._id}/stage`, {
        stage: 'Cancelled',
        cancellationReason: cancelReasonText.trim(),
        cancelledBy: cancelledBySource,
      });
      const updated = res.data?.data;
      setProjects((prev) =>
        prev.map((p) =>
          p._id === cancelModalProject._id
            ? updated || {
                ...p,
                stage: 'Cancelled',
                cancellationReason: cancelReasonText.trim(),
                cancelledBy: cancelledBySource,
              }
            : p
        )
      );
      setCancelModalProject(null);
      setCancelReasonText('');
    } catch (err) {
      setCancelModalError(err.response?.data?.message || 'Failed to cancel project.');
    } finally {
      setSavingCancel(false);
    }
  };

  // Toggle member in Create/Edit Modal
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

  // Save Reassign Team Modal
  const handleSaveReassignment = async (e) => {
    e.preventDefault();
    if (!reassignProject) return;
    setSavingReassign(true);
    try {
      const res = await api.put(`/projects/${reassignProject._id}`, {
        assignedTeam: reassignTeamIds,
      });
      const updated = res.data?.data;
      if (updated) {
        setProjects((prev) =>
          prev.map((p) => (p._id === reassignProject._id ? updated : p))
        );
      }
      setReassignProject(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reassign project team.');
    } finally {
      setSavingReassign(false);
    }
  };

  // Submit Create or Edit Project
  const handleSaveProject = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!form.projectName.trim()) {
      setModalError('Project name is required.');
      return;
    }
    if (!form.client) {
      setModalError('Please select a client.');
      return;
    }
    if (form.stage === 'Cancelled' && !form.cancellationReason.trim()) {
      setModalError('Cancellation reason is required when marking a project as Cancelled.');
      return;
    }

    setSavingProject(true);
    try {
      const payload = {
        projectName: form.projectName.trim(),
        projectType: form.projectType || 'Other',
        client: form.client,
        stage: form.stage,
        assignedTeam: form.assignedTeam,
        budget: Number(form.budget) || 0,
        paidAmount: Number(form.paidAmount) || 0,
        deadline: form.deadline || undefined,
        cancellationReason:
          form.stage === 'Cancelled' ? form.cancellationReason.trim() : form.cancellationReason.trim(),
        cancelledBy: form.stage === 'Cancelled' ? form.cancelledBy : undefined,
      };

      if (editingProject?._id) {
        const res = await api.put(`/projects/${editingProject._id}`, payload);
        const updated = res.data?.data;
        if (updated) {
          setProjects((prev) =>
            prev.map((p) => (p._id === editingProject._id ? updated : p))
          );
        }
      } else {
        const res = await api.post('/projects', payload);
        if (res.data?.data) {
          setProjects((prev) => [res.data.data, ...prev]);
        }
      }

      setIsModalOpen(false);
      setEditingProject(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to save project.');
    } finally {
      setSavingProject(false);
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
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
            <Layers className="text-primary shrink-0" size={28} />
            Project Tracking
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Monitor end-to-end delivery lifecycle, edit details, reassign teams, and record cancellation reasons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Link
            to="/projects"
            className="px-3.5 py-2.5 bg-surface border border-border hover:border-primary/40 rounded-xl text-xs font-semibold text-gray-300 hover:text-white flex items-center gap-2 transition-colors"
          >
            <BarChart2 size={15} className="text-primary" />
            Project Progress
          </Link>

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
              onClick={openCreateModal}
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
            const isCancelled = project.stage === 'Cancelled';
            const currentStageIndex = isCancelled
              ? -1
              : Math.max(0, STEPPER_STAGES.indexOf(project.stage));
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
                className={`bg-surface border rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors shadow-lg ${
                  isCancelled
                    ? 'border-rose-500/35 hover:border-rose-500/60'
                    : 'border-border hover:border-primary/40'
                }`}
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
                        {project.projectType && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-background border border-border text-gray-300">
                            {project.projectType}
                          </span>
                        )}
                        {project.autoCreated && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30">
                            Auto-Created
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${StageMeta.badge}`}
                    >
                      <StageIcon size={12} />
                      {project.stage}
                    </span>
                  </div>

                  {/* Lifecycle Stepper or Cancelled Notice */}
                  {isCancelled ? (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-rose-400">
                        <span className="flex items-center gap-1.5">
                          <Ban size={13} /> Project Cancelled ({project.cancelledBy || 'Director'})
                        </span>
                        {project.cancelledAt && (
                          <span className="text-[11px] text-rose-300/75 font-normal">
                            {formatDate(project.cancelledAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-rose-100 leading-relaxed">
                        <strong className="text-rose-300">Reason:</strong>{' '}
                        {project.cancellationReason || 'No reason recorded.'}
                      </p>
                    </div>
                  ) : (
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
                              {sIdx < STEPPER_STAGES.length - 1 && (
                                <div
                                  className={`absolute top-2.5 left-1/2 w-full h-[2px] -z-10 ${
                                    sIdx < currentStageIndex
                                      ? 'bg-emerald-500/70'
                                      : 'bg-border'
                                  }`}
                                />
                              )}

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
                  )}
                </div>

                {/* Middle: Team Avatars & Deadline */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/70">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <p className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
                        Assigned Team
                      </p>
                      {isDirector && (
                        <button
                          type="button"
                          onClick={() => openReassignModal(project)}
                          className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                          title="Reassign Team Members"
                        >
                          <UserPlus size={12} /> Reassign
                        </button>
                      )}
                    </div>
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

                {/* Footer: Stage Dropdown + Edit Button (Director Only) */}
                {isDirector && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(project)}
                        className="px-3 py-1.5 rounded-lg bg-background border border-border hover:border-primary/50 text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Edit Project Details"
                      >
                        <Pencil size={13} className="text-primary" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openReassignModal(project)}
                        className="px-3 py-1.5 rounded-lg bg-background border border-border hover:border-primary/50 text-xs font-semibold text-gray-200 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Reassign Team"
                      >
                        <UserPlus size={13} className="text-accent" />
                        Reassign
                      </button>
                    </div>

                    <div className="relative flex items-center gap-2">
                      {isUpdating && (
                        <Loader2 size={14} className="animate-spin text-primary" />
                      )}
                      <select
                        id={`stage-${project._id}`}
                        value={project.stage}
                        disabled={isUpdating}
                        onChange={(e) => handleStageSelect(project, e.target.value)}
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

      {/* MODAL 1: CREATE OR EDIT PROJECT (Director Only) */}
      <AnimatePresence>
        {isModalOpen && isDirector && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setIsModalOpen(false)}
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
                    {editingProject ? <Pencil size={18} /> : <Layers size={20} />}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {editingProject ? 'Edit Project' : 'Create New Project'}
                    </h2>
                    <p className="text-xs text-gray-400">
                      {editingProject
                        ? 'Update project details, financials, team assignment, or lifecycle status'
                        : 'Assign client, delivery team, budget, and initial lifecycle stage'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Form */}
              <form
                onSubmit={handleSaveProject}
                className="flex-1 overflow-y-auto p-6 space-y-5"
              >
                {modalError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{modalError}</span>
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

                  {/* Project Type */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Project Type
                    </label>
                    <select
                      value={form.projectType}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, projectType: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    >
                      {PROJECT_TYPE_OPTIONS.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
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

                  {/* Stage */}
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Lifecycle Stage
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

                  {/* Mandatory Cancellation Reason when stage === 'Cancelled' */}
                  {form.stage === 'Cancelled' && (
                    <div className="md:col-span-2 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                          <Ban size={14} /> Cancellation Reason (Saved for Future Reference) <span className="text-red-400">*</span>
                        </label>
                        <select
                          value={form.cancelledBy}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, cancelledBy: e.target.value }))
                          }
                          className="px-3 py-1.5 bg-surface border border-border rounded-lg text-xs text-white"
                        >
                          <option value="Client">Cancelled by Client</option>
                          <option value="Director">Cancelled by Agency / Director</option>
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        required
                        value={form.cancellationReason}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, cancellationReason: e.target.value }))
                        }
                        placeholder="Describe why the project/order was cancelled..."
                        className="w-full px-3 py-2 bg-surface border border-rose-500/30 rounded-xl text-sm text-white placeholder-gray-400 resize-none"
                      />
                    </div>
                  )}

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
                    Assign / Reassign Team Members ({form.assignedTeam.length} selected)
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
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProject}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {savingProject ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        {editingProject ? <Save size={16} /> : <Plus size={16} />}
                        {editingProject ? 'Save Changes' : 'Create Project'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 2: REASSIGN TEAM MEMBERS */}
      <AnimatePresence>
        {reassignProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setReassignProject(null)}
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <UserPlus size={18} className="text-primary" />
                  <div>
                    <h2 className="text-base font-bold text-white">Reassign Project Team</h2>
                    <p className="text-xs text-gray-400 truncate max-w-[260px]">
                      {reassignProject.projectName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReassignProject(null)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveReassignment} className="p-6 space-y-4">
                <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto p-1">
                  {teamUsers.map((member) => {
                    const selected = reassignTeamIds.includes(member._id);
                    return (
                      <button
                        key={member._id}
                        type="button"
                        onClick={() =>
                          setReassignTeamIds((prev) =>
                            prev.includes(member._id)
                              ? prev.filter((id) => id !== member._id)
                              : [...prev, member._id]
                          )
                        }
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
                            <p className="text-[10px] text-gray-400 capitalize">{member.role}</p>
                          </div>
                        </div>
                        {selected && <Check size={14} className="text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setReassignProject(null)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingReassign}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {savingReassign && <Loader2 size={14} className="animate-spin" />}
                    Save Reassignment
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 3: PROJECT CANCELLATION REASON (Mandatory) */}
      <AnimatePresence>
        {cancelModalProject && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => setCancelModalProject(null)}
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-rose-500/40 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-2.5 text-rose-400">
                  <Ban size={19} />
                  <div>
                    <h2 className="text-base font-bold text-white">Cancel Project</h2>
                    <p className="text-xs text-gray-400 truncate max-w-[260px]">
                      {cancelModalProject.projectName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelModalProject(null)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleConfirmCancelProject} className="p-6 space-y-4">
                {cancelModalError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    {cancelModalError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Cancelled By
                  </label>
                  <select
                    value={cancelledBySource}
                    onChange={(e) => setCancelledBySource(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white"
                  >
                    <option value="Client">Client Cancelled Order</option>
                    <option value="Director">Agency / Director Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Cancellation Reason (Required for future reference) <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={cancelReasonText}
                    onChange={(e) => setCancelReasonText(e.target.value)}
                    placeholder="Explain why this project or client order was cancelled..."
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white resize-none"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setCancelModalProject(null)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={savingCancel}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {savingCancel && <Loader2 size={14} className="animate-spin" />}
                    Confirm Cancellation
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
