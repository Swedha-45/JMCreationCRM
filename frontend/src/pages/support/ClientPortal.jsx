import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import {
  Building2, User, Mail, Phone, Plus, Search, FileText,
  ChevronDown, ChevronUp, RefreshCw, AlertCircle, Briefcase,
  Clock, IndianRupee, Layers, Calendar, ExternalLink, Download, X, Loader2, Trash2, Pencil, Ban,
  Snowflake, RotateCcw, CheckCircle2, ArrowRight
} from 'lucide-react';
import AddClientModal from './AddClientModal';
import AddServiceModal from './AddServiceModal';
import Client360Modal from './Client360Modal';
import { Eye } from 'lucide-react';

const DIVISION_TABS = ['All Clients', 'Jina Groups', 'JM Creations'];
const CATEGORY_OPTIONS = ['Event', 'Hospital', 'Birthday', 'Corporate', 'Web Development', 'Other'];
const PRIORITY_OPTIONS = ['High', 'Medium', 'Low'];

const PRIORITY_DOT_STYLES = {
  High: { dot: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.65)]', text: 'text-red-400' },
  Medium: { dot: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.55)]', text: 'text-amber-400' },
  Low: { dot: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)]', text: 'text-emerald-400' },
};

const DIVISION_BADGE_STYLES = {
  'JM Creations': 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  'Jina Groups': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
};

const ClientPortal = () => {
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [interns, setInterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creationSuccessMsg, setCreationSuccessMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [clientStatusTab, setClientStatusTab] = useState('Active'); // 'Active' | 'Cancelled'
  const [divisionTab, setDivisionTab] = useState('All Clients');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [filterStatus, setFilterStatus] = useState('all');

  const [expandedClientIds, setExpandedClientIds] = useState(new Set());
  const [deletingClientId, setDeletingClientId] = useState(null);
  const [unfreezingClientId, setUnfreezingClientId] = useState(null);

  // Freeze / Soft-Delete Client Modal State
  const [freezeTarget, setFreezeTarget] = useState(null);
  const [freezeReason, setFreezeReason] = useState('');
  const [freezeError, setFreezeError] = useState('');
  const [freezingClient, setFreezingClient] = useState(false);

  // Modal States
  const [client360Target, setClient360Target] = useState(null);
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [selectedClientForService, setSelectedClientForService] = useState(null);
  const [refreshDocsKey] = useState(0);

  // Client Order / Service Cancellation Reason Modal
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null); // { clientId, companyName, service }
  const [cancelReasonText, setCancelReasonText] = useState('');
  const [cancelOrderError, setCancelOrderError] = useState('');
  const [savingOrderCancel, setSavingOrderCancel] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    setError('');
    try {
      const [clientsRes, internsRes, projectsRes] = await Promise.all([
        api.get('/clients?status=all'),
        api.get('/users?role=intern').catch(() => api.get('/users')),
        api.get('/projects').catch(() => ({ data: { data: [] } })),
      ]);

      setClients(clientsRes.data?.data || []);
      setProjects(projectsRes.data?.data || []);
      const internsData = internsRes.data?.data || [];
      setInterns(internsData.filter((u) => ['intern', 'employee', 'director'].includes(u.role)));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  };

  const toggleClientDetails = (clientId) => {
    setExpandedClientIds((prev) => {
      const next = new Set(prev);
      if (next.has(clientId)) next.delete(clientId);
      else next.add(clientId);
      return next;
    });
  };

  const handleAddClient = async (newClient, newProject, successText) => {
    setCreationSuccessMsg(
      successText || 'Client created and project assigned automatically!'
    );
    await fetchInitialData();
    if (newClient?._id) setExpandedClientIds((prev) => new Set(prev).add(newClient._id));
  };

  const handleClientUpdated = (updatedClient) => {
    if (!updatedClient?._id) return;
    setClients((prev) =>
      prev.map((c) => (c._id === updatedClient._id ? updatedClient : c))
    );
  };

  const openEditClientModal = (client, e) => {
    if (e) e.stopPropagation();
    setEditingClient(client);
    setIsAddClientOpen(true);
  };

  // Reassign personInCharge on a client service
  const handleReassignService = async (clientId, serviceId, newUserId) => {
    try {
      const res = await api.put(`/clients/${clientId}/service/${serviceId}`, {
        personInCharge: newUserId || null,
      });
      if (res.data?.data) {
        handleClientUpdated(res.data.data);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reassign service owner.');
    }
  };

  // Confirm Client Order / Service Cancellation with mandatory reason
  const handleConfirmCancelOrder = async (e) => {
    e.preventDefault();
    if (!cancelOrderTarget) return;
    if (!cancelReasonText.trim()) {
      setCancelOrderError('Please enter the client cancellation reason for future reference.');
      return;
    }

    setSavingOrderCancel(true);
    setCancelOrderError('');
    try {
      const res = await api.put(
        `/clients/${cancelOrderTarget.clientId}/service/${cancelOrderTarget.service._id}`,
        {
          status: 'Cancelled',
          cancellationReason: cancelReasonText.trim(),
          cancelledBy: 'Client',
        }
      );
      if (res.data?.data) {
        handleClientUpdated(res.data.data);
      }
      setCancelOrderTarget(null);
      setCancelReasonText('');
    } catch (err) {
      setCancelOrderError(err.response?.data?.message || 'Failed to cancel order.');
    } finally {
      setSavingOrderCancel(false);
    }
  };

  const handleAddService = async (updatedClient) => {
    await fetchInitialData();
    if (updatedClient?._id) setExpandedClientIds((prev) => new Set(prev).add(updatedClient._id));
  };

  const handleOpenFreezeModal = (client, e) => {
    if (e) e.stopPropagation();
    setFreezeTarget(client);
    setFreezeReason(client.cancellationReason || '');
    setFreezeError('');
  };

  const handleConfirmFreezeClient = async (e) => {
    e.preventDefault();
    if (!freezeTarget) return;
    if (!freezeReason.trim()) {
      setFreezeError('Cancellation reason is required to freeze this client.');
      return;
    }

    setFreezingClient(true);
    setFreezeError('');
    try {
      await api.put(`/clients/${freezeTarget._id}/freeze`, {
        reason: freezeReason.trim(),
      });
      setExpandedClientIds((prev) => {
        const next = new Set(prev);
        next.delete(freezeTarget._id);
        return next;
      });
      setFreezeTarget(null);
      setFreezeReason('');
      await fetchInitialData();
    } catch (err) {
      setFreezeError(err.response?.data?.message || 'Failed to freeze client.');
    } finally {
      setFreezingClient(false);
    }
  };

  const handleUnfreezeClient = async (clientId) => {
    setUnfreezingClientId(clientId);
    try {
      await api.put(`/clients/${clientId}/unfreeze`);
      await fetchInitialData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to unfreeze client.');
    } finally {
      setUnfreezingClientId(null);
    }
  };

  const handleDeleteClient = async (clientId, companyName = 'this client') => {
    if (
      !window.confirm(
        `WARNING: Are you sure you want to permanently delete "${companyName}"? All associated documents and call logs will be lost forever.`
      )
    ) {
      return;
    }

    if (
      !window.confirm(
        `FINAL CONFIRMATION: Permanently erase "${companyName}" from the database? This cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingClientId(clientId);
    try {
      await api.delete('/clients/' + clientId);
      setClients((prev) => prev.filter((c) => c._id !== clientId));
      setExpandedClientIds((prev) => {
        const next = new Set(prev);
        next.delete(clientId);
        return next;
      });
    } catch (err) {
      console.error("Failed to delete client", err);
      alert(err.response?.data?.message || 'Failed to delete client.');
    } finally {
      setDeletingClientId(null);
    }
  };

  const openAddServiceModal = (client, e) => {
    if (e) e.stopPropagation();
    setSelectedClientForService(client);
    setIsAddServiceOpen(true);
  };

  const getClientFinancials = (client) => {
    const services = Array.isArray(client.services) ? client.services : [];
    const totalAgreed = services.reduce((sum, s) => sum + (Number(s.agreedPrice) || 0), 0);
    const totalPaid = services.reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);
    const totalPending = Math.max(0, totalAgreed - totalPaid);
    return { totalAgreed, totalPaid, totalPending, serviceCount: services.length };
  };

  const activeClients = useMemo(
    () => clients.filter((client) => client.status !== 'Cancelled'),
    [clients]
  );

  const frozenClients = useMemo(
    () => clients.filter((client) => client.status === 'Cancelled'),
    [clients]
  );

  // Active-only financial totals (frozen/cancelled clients excluded)
  const activeFinancialTotals = useMemo(() => {
    return activeClients.reduce(
      (acc, client) => {
        const fin = getClientFinancials(client);
        acc.totalPaid += fin.totalPaid;
        acc.totalPending += fin.totalPending;
        return acc;
      },
      { totalPaid: 0, totalPending: 0 }
    );
  }, [activeClients]);

  const baseTabClients = clientStatusTab === 'Active' ? activeClients : frozenClients;

  const filteredClients = useMemo(() => {
    return baseTabClients.filter((client) => {
      const clientDivision = client.division || 'JM Creations';
      const clientCategory = client.category || 'Other';
      const clientPriority = client.priority || 'Medium';

      // 1. Division Tab Filter
      if (divisionTab !== 'All Clients' && clientDivision !== divisionTab) {
        return false;
      }

      // 2. Category Dropdown Filter
      if (categoryFilter !== 'All' && clientCategory !== categoryFilter) {
        return false;
      }

      // 3. Priority Dropdown Filter
      if (priorityFilter !== 'All' && clientPriority !== priorityFilter) {
        return false;
      }

      // 4. Search Term Filter
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        client.companyName?.toLowerCase().includes(q) ||
        client.contactPerson?.toLowerCase().includes(q) ||
        client.email?.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      // 5. Financial Status Filter
      if (filterStatus === 'pending') return getClientFinancials(client).totalPending > 0;
      if (filterStatus === 'paid') return getClientFinancials(client).totalPending === 0;
      return true;
    });
  }, [baseTabClients, searchTerm, divisionTab, categoryFilter, priorityFilter, filterStatus]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Client Portal</h1>
          <p className="text-gray-400 text-sm mt-1">Manage clients, services, and generate invoices.</p>
        </div>
        <div className="flex gap-3 self-start sm:self-auto">
          <button onClick={fetchInitialData} className="p-2.5 bg-surface border border-border rounded-xl text-gray-400 hover:text-white shrink-0 transition-colors">
            <RefreshCw className={`w-5 h-5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => { setEditingClient(null); setIsAddClientOpen(true); }} className="px-5 py-2.5 bg-primary text-white font-medium rounded-xl flex items-center gap-2 shrink-0 hover:bg-primary/90 transition-colors cursor-pointer">
            <Plus size={18} className="shrink-0" /> Add Client
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl">{error}</div>}

      {creationSuccessMsg && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span className="font-medium">{creationSuccessMsg}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/projects"
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              View Project in Project Tracking <ArrowRight size={13} />
            </Link>
            <button
              type="button"
              onClick={() => setCreationSuccessMsg('')}
              className="text-emerald-400 hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Top Status Switcher (Active vs Cancelled/Frozen) & Active Financials */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setClientStatusTab('Active')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              clientStatusTab === 'Active'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-surface border border-border text-gray-400 hover:text-white'
            }`}
          >
            <Building2 size={15} />
            <span>Active Clients</span>
            <span className="px-2 py-0.5 rounded-full text-xs bg-background/70 text-gray-200">
              {activeClients.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setClientStatusTab('Cancelled')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              clientStatusTab === 'Cancelled'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'bg-surface border border-border text-gray-400 hover:text-white'
            }`}
          >
            <Snowflake size={15} />
            <span>Cancelled / Frozen</span>
            <span className="px-2 py-0.5 rounded-full text-xs bg-background/70 text-gray-200">
              {frozenClients.length}
            </span>
          </button>
        </div>

        {/* Active Financial Summary (Frozen clients excluded) */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-surface border border-border flex items-center gap-2">
            <span className="text-gray-400">Active Collected:</span>
            <span className="text-emerald-400 font-bold">
              ₹{activeFinancialTotals.totalPaid.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-surface border border-border flex items-center gap-2">
            <span className="text-gray-400">Active Pending:</span>
            <span className="text-amber-400 font-bold">
              ₹{activeFinancialTotals.totalPending.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Division Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {DIVISION_TABS.map((tab) => {
          const isActive = divisionTab === tab;
          const count =
            tab === 'All Clients'
              ? baseTabClients.length
              : baseTabClients.filter((c) => (c.division || 'JM Creations') === tab).length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setDivisionTab(tab)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                isActive
                  ? 'bg-primary text-white shadow-lg shadow-primary/20'
                  : 'bg-surface border border-border text-gray-400 hover:text-white hover:border-primary/40'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  isActive ? 'bg-white/20 text-white' : 'bg-background text-gray-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 shrink-0 pointer-events-none" />
            <input
              type="text"
              placeholder="Search company, contact or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-surface border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* Category Filter Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by Category"
            className="px-3.5 py-2 bg-surface border border-border rounded-xl text-sm text-gray-200 focus:outline-none focus:border-primary transition-colors"
          >
            <option value="All">All Categories</option>
            {CATEGORY_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Priority Filter Dropdown */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by Priority"
            className="px-3.5 py-2 bg-surface border border-border rounded-xl text-sm text-gray-200 focus:outline-none focus:border-primary transition-colors"
          >
            <option value="All">All Priorities</option>
            {PRIORITY_OPTIONS.map((prio) => (
              <option key={prio} value={prio}>
                {prio} Priority
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 self-start lg:self-auto">
          {['all', 'pending', 'paid'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize shrink-0 transition-colors cursor-pointer ${
                filterStatus === status
                  ? 'bg-primary/20 text-primary border border-primary/40'
                  : 'bg-surface border border-border text-gray-400 hover:text-white'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Content View: Active Clients Table (Desktop) & Cards (Mobile) vs Cancelled/Frozen Cards */}
      {clientStatusTab === 'Active' ? (
        <div className="space-y-4">
          {/* Mobile Cards (< md) */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="bg-surface border border-border rounded-2xl p-6 text-center text-gray-400 text-sm">
                Loading clients...
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="bg-surface border border-border rounded-2xl p-8 text-center text-gray-400 text-sm">
                No active clients match the selected division, category, priority, or search filters.
              </div>
            ) : (
              filteredClients.map((client) => {
                const isExpanded = expandedClientIds.has(client._id);
                const fin = getClientFinancials(client);
                const linkedProjects = projects.filter(
                  (proj) => String(proj.client?._id || proj.client) === String(client._id)
                );
                const clientDivision = client.division || 'JM Creations';
                const clientCategory = client.category || 'Other';
                const clientPriority = client.priority || 'Medium';
                const priorityStyle = PRIORITY_DOT_STYLES[clientPriority] || PRIORITY_DOT_STYLES.Medium;
                const divisionBadgeClass =
                  DIVISION_BADGE_STYLES[clientDivision] || DIVISION_BADGE_STYLES['JM Creations'];

                return (
                  <div
                    key={client._id}
                    className="bg-surface border border-border rounded-2xl p-4 space-y-3 shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            title={`${clientPriority} Priority`}
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${priorityStyle.dot}`}
                          />
                          <h3 className="font-bold text-white text-base truncate">{client.companyName}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${divisionBadgeClass}`}
                          >
                            {clientDivision}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-background border border-border text-[11px] text-gray-300 font-medium">
                            {clientCategory}
                          </span>
                          <span className={`text-[11px] font-medium ${priorityStyle.text}`}>
                            {clientPriority}
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-1 bg-indigo-500/10 text-indigo-400 rounded text-[11px] font-semibold shrink-0">
                        {fin.serviceCount} Services
                      </span>
                    </div>

                    <div className="text-xs text-gray-400 space-y-1">
                      <p className="text-gray-200 font-medium">
                        {client.contactPerson} • {client.phone}
                      </p>
                      {client.address && <p className="truncate">{client.address}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-background border border-border text-xs">
                      <div>
                        <span className="text-[10px] text-gray-500 uppercase block">Paid</span>
                        <span className="font-mono font-bold text-emerald-400">
                          ₹{fin.totalPaid.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-gray-500 uppercase block">Pending</span>
                        <span className="font-mono font-bold text-amber-400">
                          ₹{fin.totalPending.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-2 border-t border-border/70 space-y-3">
                        {linkedProjects.length > 0 && (
                          <div className="p-3 rounded-xl bg-background border border-primary/25 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary border border-primary/30">
                                {linkedProjects[0].projectType || 'Project'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                                {linkedProjects[0].stage || 'Development'}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-white truncate">
                              {linkedProjects[0].projectName}
                            </p>
                            <Link
                              to="/projects"
                              className="text-[11px] text-primary inline-flex items-center gap-1 font-semibold"
                            >
                              View Project <ArrowRight size={12} />
                            </Link>
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-gray-300">Services</span>
                          <button
                            type="button"
                            onClick={() => openAddServiceModal(client)}
                            className="px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Plus size={12} /> Add Service
                          </button>
                        </div>

                        {(client.services || []).length === 0 ? (
                          <p className="text-xs text-gray-500">No services added yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {(client.services || []).map((svc, idx) => (
                              <div
                                key={svc._id || idx}
                                className="p-2.5 rounded-lg bg-background border border-border text-xs flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-white font-medium truncate">{svc.serviceName}</p>
                                  <p className="text-[11px] text-gray-400">
                                    Agreed: ₹{Number(svc.agreedPrice || 0).toLocaleString('en-IN')}
                                  </p>
                                </div>
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary shrink-0">
                                  {svc.status || 'Active'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                      <button
                        type="button"
                        onClick={() => setClient360Target(client)}
                        className="flex-1 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye size={14} /> 360 View
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleClientDetails(client._id)}
                        className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-gray-200 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {isExpanded ? 'Hide' : 'Details'}
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => openEditClientModal(client, e)}
                        title="Edit Client"
                        className="p-2 rounded-xl border border-border bg-background text-gray-300 hover:text-primary cursor-pointer"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenFreezeModal(client, e)}
                        title="Freeze / Cancel Client"
                        className="p-2 rounded-xl border border-sky-500/20 bg-sky-500/10 text-sky-400 cursor-pointer"
                      >
                        <Snowflake size={15} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
            <table className="w-full text-left text-sm">
            <thead className="bg-background border-b border-border text-gray-400 text-xs uppercase">
              <tr>
                <th className="py-4 px-4">Client Name</th>
                <th className="py-4 px-4">Contact</th>
                <th className="py-4 px-4">Services</th>
                <th className="py-4 px-4">Financials</th>
                <th className="py-4 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={5} className="p-6 text-center text-gray-400">Loading clients...</td></tr>
              ) : filteredClients.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-gray-400">No active clients match the selected division, category, priority, or search filters.</td></tr>
              ) : filteredClients.map((client) => {
                const isExpanded = expandedClientIds.has(client._id);
                const fin = getClientFinancials(client);
                const linkedProjects = projects.filter(
                  (proj) => String(proj.client?._id || proj.client) === String(client._id)
                );
                return (
                  <ClientTableRow
                    key={client._id}
                    client={client}
                    fin={fin}
                    linkedProjects={linkedProjects}
                    interns={interns}
                    isExpanded={isExpanded}
                    refreshDocsKey={refreshDocsKey}
                    onToggleDetails={() => toggleClientDetails(client._id)}
                    onOpenAddService={() => openAddServiceModal(client)}
                    onEditClient={(e) => openEditClientModal(client, e)}
                    onFreezeClient={(e) => handleOpenFreezeModal(client, e)}
                    onOpen360={() => setClient360Target(client)}
                    onReassignService={(serviceId, userId) => handleReassignService(client._id, serviceId, userId)}
                    onCancelService={(service) => {
                      setCancelOrderTarget({ clientId: client._id, companyName: client.companyName, service });
                      setCancelReasonText(service.cancellationReason || '');
                      setCancelOrderError('');
                    }}
                  />
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      ) : (
        /* --- CANCELLED / FROZEN CLIENTS ARCHIVE VIEW --- */
        <div className="space-y-4">
          {loading ? (
            <div className="bg-surface border border-border rounded-2xl p-8 text-center text-gray-400">
              Loading frozen clients...
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="bg-surface/60 border border-border rounded-2xl p-10 text-center text-gray-400">
              <Snowflake size={28} className="mx-auto mb-2 text-sky-400/70" />
              <p className="text-sm font-medium text-gray-300">No cancelled or frozen clients found.</p>
              <p className="text-xs text-gray-500 mt-1">Frozen client records are archived here and can be restored anytime.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredClients.map((client) => {
                const clientDivision = client.division || 'JM Creations';
                const divisionBadgeClass =
                  DIVISION_BADGE_STYLES[clientDivision] || DIVISION_BADGE_STYLES['JM Creations'];
                const frozenDate = client.cancelledAt
                  ? new Date(client.cancelledAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Date unknown';

                return (
                  <div
                    key={client._id}
                    className="bg-surface/60 opacity-80 hover:opacity-100 border border-border rounded-2xl p-5 transition-all shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Snowflake size={16} className="text-sky-400 shrink-0" />
                        <h3 className="text-base font-bold text-white truncate">{client.companyName}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${divisionBadgeClass}`}>
                          {clientDivision}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/10 text-red-300 border border-red-500/20">
                          Cancelled / Frozen
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <User size={12} className="text-gray-500" /> {client.contactPerson}
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone size={12} className="text-gray-500" /> {client.phone}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar size={12} className="text-gray-500" /> Frozen on {frozenDate}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-background/70 border border-border/80 text-xs">
                        <span className="text-gray-400 font-semibold uppercase tracking-wider text-[10px] block mb-0.5">
                          Cancellation Reason
                        </span>
                        <p className="text-gray-200 leading-relaxed">
                          {client.cancellationReason || 'No cancellation reason recorded.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0 lg:self-end">
                      <button
                        type="button"
                        onClick={() => setClient360Target(client)}
                        className="px-4 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Eye size={14} /> 360 View
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUnfreezeClient(client._id)}
                        disabled={unfreezingClientId === client._id}
                        className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {unfreezingClientId === client._id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <RotateCcw size={14} />
                        )}
                        Unfreeze / Restore
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteClient(client._id, client.companyName)}
                        disabled={deletingClientId === client._id}
                        className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {deletingClientId === client._id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        Permanently Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <Client360Modal
        isOpen={Boolean(client360Target)}
        clientId={client360Target?._id}
        initialClient={client360Target}
        onClose={() => setClient360Target(null)}
        onEditClient={(clientObj) => openEditClientModal(clientObj)}
      />

      <AddClientModal
        isOpen={isAddClientOpen}
        onClose={() => { setIsAddClientOpen(false); setEditingClient(null); }}
        onClientCreated={handleAddClient}
        onClientUpdated={handleClientUpdated}
        editingClient={editingClient}
        interns={interns}
      />

      <AddServiceModal
        isOpen={isAddServiceOpen}
        onClose={() => { setIsAddServiceOpen(false); setSelectedClientForService(null); }}
        client={selectedClientForService}
        onServiceAdded={handleAddService}
        interns={interns}
      />

      {/* Client Order Cancellation Reason Modal */}
      {cancelOrderTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setCancelOrderTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-rose-500/40 rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <div className="flex items-center gap-2.5 text-rose-400">
                <Ban size={18} />
                <div>
                  <h3 className="text-base font-bold text-white">Cancel Client Order</h3>
                  <p className="text-xs text-gray-400">
                    {cancelOrderTarget.companyName} &bull; {cancelOrderTarget.service?.serviceName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCancelOrderTarget(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelOrder} className="p-6 space-y-4">
              {cancelOrderError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {cancelOrderError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Client Cancellation Reason (Saved for future use) <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  placeholder="Note why the client cancelled this order (budget, timeline, scope change, etc.)..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setCancelOrderTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={savingOrderCancel}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {savingOrderCancel && <Loader2 size={14} className="animate-spin" />}
                  Save Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Freeze / Cancel Client Reason Modal */}
      {freezeTarget && (
        <div
          onClick={() => !freezingClient && setFreezeTarget(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
                  <Snowflake size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Freeze / Cancel Client</h3>
                  <p className="text-xs text-gray-400 truncate max-w-[260px]">
                    {freezeTarget.companyName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFreezeTarget(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmFreezeClient} className="p-6 space-y-4">
              {freezeError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {freezeError}
                </div>
              )}

              <p className="text-xs text-gray-400 leading-relaxed">
                Freezing archives this client instead of deleting their documents and history. You can restore them anytime from the <strong className="text-sky-300">Cancelled / Frozen</strong> tab.
              </p>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Cancellation Reason <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={freezeReason}
                  onChange={(e) => setFreezeReason(e.target.value)}
                  placeholder="Enter why this client cancelled or paused..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white resize-none focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setFreezeTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={freezingClient}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {freezingClient ? <Loader2 size={14} className="animate-spin" /> : <Snowflake size={14} />}
                  Freeze Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const ClientTableRow = ({
  client,
  fin,
  linkedProjects = [],
  interns = [],
  isExpanded,
  refreshDocsKey,
  onToggleDetails,
  onOpenAddService,
  onEditClient,
  onFreezeClient,
  onOpen360,
  onReassignService,
  onCancelService,
}) => {
  const services = Array.isArray(client.services) ? client.services : [];
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [viewingDocId, setViewingDocId] = useState(null);
  const [activePdfModal, setActivePdfModal] = useState(null);

  // Call History States
  const [calls, setCalls] = useState([]);
  const [loadingCalls, setLoadingCalls] = useState(false);
  const [isLogCallOpen, setIsLogCallOpen] = useState(false);
  const [submittingCall, setSubmittingCall] = useState(false);
  const [callError, setCallError] = useState('');
  const [callForm, setCallForm] = useState({
    date: new Date().toISOString().split('T')[0],
    duration: '15 mins',
    notes: '',
  });

  // Fetch calls for this client
  const fetchCalls = async () => {
    setLoadingCalls(true);
    try {
      const res = await api.get(`/calls/${client._id}`);
      setCalls(res.data.data || []);
    } catch (err) {
      console.error("Failed to load calls", err);
    } finally {
      setLoadingCalls(false);
    }
  };

  // Fetch saved documents and calls when the row is expanded or when refreshed
  useEffect(() => {
    if (isExpanded) {
      const fetchDocs = async () => {
        setLoadingDocs(true);
        try {
          const res = await api.get(`/documents/client/${client._id}`);
          setDocuments(res.data.data || []);
        } catch (err) {
          console.error("Failed to load documents", err);
        } finally {
          setLoadingDocs(false);
        }
      };
      fetchDocs();
      fetchCalls();
    }
  }, [isExpanded, client._id, refreshDocsKey]);

  // Handle logging a new call
  const handleLogCall = async (e) => {
    e.preventDefault();
    setSubmittingCall(true);
    setCallError('');
    try {
      await api.post('/calls', {
        clientId: client._id,
        date: callForm.date,
        duration: callForm.duration,
        notes: callForm.notes,
      });
      setCallForm({
        date: new Date().toISOString().split('T')[0],
        duration: '15 mins',
        notes: '',
      });
      setIsLogCallOpen(false);
      await fetchCalls();
    } catch (err) {
      setCallError(err.response?.data?.message || 'Failed to log call.');
    } finally {
      setSubmittingCall(false);
    }
  };

  // Handle viewing the saved PDF directly from database
  const handleViewPDF = async (doc) => {
    try {
      setViewingDocId(doc._id);
      const res = await api.get(`/documents/${doc._id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const fileUrl = window.URL.createObjectURL(blob);
      setActivePdfModal({
        url: fileUrl,
        invoiceNo: doc.invoiceNo,
        templateType: doc.templateType,
        totalAmount: doc.totalAmount,
      });
    } catch (err) {
      console.error("Failed to view PDF", err);
      alert("Failed to load PDF document. Please try again.");
    } finally {
      setViewingDocId(null);
    }
  };

  const [deletingDocId, setDeletingDocId] = useState(null);
  const [deletingCallId, setDeletingCallId] = useState(null);

  // Handle deleting a saved document
  const handleDeleteDocument = async (docId) => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    setDeletingDocId(docId);
    try {
      await api.delete(`/documents/${docId}`);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (err) {
      console.error("Failed to delete document", err);
      alert(err.response?.data?.message || "Failed to delete document.");
    } finally {
      setDeletingDocId(null);
    }
  };

  // Handle deleting a call log
  const handleDeleteCall = async (callId) => {
    if (!window.confirm("Are you sure you want to delete this call log?")) return;
    setDeletingCallId(callId);
    try {
      await api.delete(`/calls/${callId}`);
      setCalls((prev) => prev.filter((c) => c._id !== callId));
    } catch (err) {
      console.error("Failed to delete call log", err);
      alert(err.response?.data?.message || "Failed to delete call log.");
    } finally {
      setDeletingCallId(null);
    }
  };

  const clientDivision = client.division || 'JM Creations';
  const clientCategory = client.category || 'Other';
  const clientPriority = client.priority || 'Medium';
  const priorityStyle = PRIORITY_DOT_STYLES[clientPriority] || PRIORITY_DOT_STYLES.Medium;
  const divisionBadgeClass =
    DIVISION_BADGE_STYLES[clientDivision] || DIVISION_BADGE_STYLES['JM Creations'];

  return (
    <>
      <tr className={`hover:bg-white/[0.02] transition-colors ${isExpanded ? 'bg-white/[0.02]' : ''}`}>
        <td className="py-4 px-4">
          <div className="font-semibold text-white flex flex-wrap items-center gap-2">
            <span
              title={`${clientPriority} Priority`}
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${priorityStyle.dot}`}
            />
            <Building2 size={16} className="text-primary shrink-0" />
            <span>{client.companyName}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${divisionBadgeClass}`}
            >
              {clientDivision}
            </span>
          </div>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-2 max-w-[260px]">
            <span className={`font-medium shrink-0 ${priorityStyle.text}`}>{clientPriority} Priority</span>
            {client.address && <span className="truncate">• {client.address}</span>}
          </div>
        </td>
        <td className="py-4 px-4">
          <div className="text-white font-medium">{client.contactPerson}</div>
          <div className="text-xs text-gray-400">{client.phone}</div>
          <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-background border border-border text-[11px] text-gray-300 font-medium">
            {clientCategory}
          </span>
        </td>
        <td className="py-4 px-4 whitespace-nowrap">
          <span className="px-2 py-1 bg-indigo-500/10 text-indigo-400 rounded text-xs font-semibold inline-block shrink-0">
            {fin.serviceCount} Services
          </span>
        </td>
        <td className="py-4 px-4 whitespace-nowrap">
          <div className="text-xs space-y-0.5 sm:space-y-0 sm:space-x-2">
            <span className="text-emerald-400 block sm:inline">Paid: ₹{fin.totalPaid.toLocaleString('en-IN')}</span>
            <span className="text-amber-400 block sm:inline">Pending: ₹{fin.totalPending.toLocaleString('en-IN')}</span>
          </div>
        </td>
        <td className="py-4 px-4 text-right whitespace-nowrap">
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen360();
              }}
              title="Open Client 360° Dashboard"
              className="px-3 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-300 hover:bg-sky-500/20 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Eye size={14} className="shrink-0" /> 360 View
            </button>

            <button
              type="button"
              onClick={onEditClient}
              title="Edit Client"
              className="p-1.5 rounded-lg border border-border bg-background text-gray-300 hover:text-primary hover:border-primary/40 text-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Pencil size={14} className="shrink-0" />
            </button>

            <button
              type="button"
              onClick={onToggleDetails}
              className="px-3 py-1.5 rounded-lg border border-border bg-background text-gray-300 hover:text-white text-xs flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            >
              {isExpanded ? 'Hide' : 'Details'}
              {isExpanded ? <ChevronUp size={14} className="shrink-0" /> : <ChevronDown size={14} className="shrink-0" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFreezeClient(e);
              }}
              title="Freeze / Cancel Client"
              className="p-1.5 rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-400 hover:text-sky-300 hover:bg-sky-500/20 text-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Snowflake size={14} className="shrink-0" />
            </button>
          </div>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-background/40">
          <td colSpan="5" className="p-6 border-b border-border">

            {/* LINKED AUTO-CREATED PROJECT INDICATOR */}
            {linkedProjects.length > 0 && (
              <div className="mb-6 p-4 rounded-xl bg-surface border border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30 inline-flex items-center gap-1">
                      <Layers size={12} />
                      {linkedProjects[0].autoCreated ? 'Auto-Created Project' : 'Linked Project'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-background border border-border text-gray-300">
                      {linkedProjects[0].projectType || 'Other'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                      Stage: {linkedProjects[0].stage || 'Development'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white truncate">
                    {linkedProjects[0].projectName}
                  </p>
                </div>

                <Link
                  to="/projects"
                  className="px-4 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors self-start sm:self-auto"
                >
                  View Project in Project Tracking <ArrowRight size={14} />
                </Link>
              </div>
            )}

            {/* SERVICES SECTION */}
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-border/50">
              <h4 className="font-bold text-white text-sm">Services for {client.companyName}</h4>
              <button onClick={onOpenAddService} className="px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors">
                <Plus size={14} className="shrink-0" /> Add Service
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {services.map((service, i) => {
                const isCancelled = service.status === 'Cancelled';
                return (
                  <div
                    key={service._id || i}
                    className={`bg-surface border p-4 rounded-xl flex flex-col justify-between space-y-3 ${
                      isCancelled ? 'border-rose-500/40' : 'border-border'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="font-semibold text-white">{service.serviceName}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold shrink-0 border ${
                            isCancelled
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : 'bg-primary/10 text-primary border-primary/20'
                          }`}
                        >
                          {service.status}
                        </span>
                      </div>

                      {/* Reassign Person In Charge */}
                      <div className="text-xs text-gray-400 mb-2">
                        <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1">
                          Assigned To (Reassign)
                        </label>
                        <select
                          value={service.personInCharge?._id || service.personInCharge || ''}
                          onChange={(e) =>
                            service._id && onReassignService(service._id, e.target.value)
                          }
                          className="w-full px-2.5 py-1.5 bg-background border border-border rounded-lg text-xs text-white focus:border-primary"
                        >
                          <option value="">Unassigned</option>
                          {interns.map((member) => (
                            <option key={member._id} value={member._id}>
                              {member.name} ({member.role})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex justify-between text-xs mb-2">
                        <span className="text-gray-400">Agreed: ₹{service.agreedPrice?.toLocaleString('en-IN')}</span>
                        <span className="text-emerald-400">Paid: ₹{service.paidAmount?.toLocaleString('en-IN')}</span>
                      </div>

                      {/* Preserved Cancellation Reason for Future Reference */}
                      {isCancelled && service.cancellationReason && (
                        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-200 mb-2">
                          <strong className="text-rose-400 block">Client Cancellation Note:</strong>
                          <span>{service.cancellationReason}</span>
                        </div>
                      )}
                    </div>

                    {!isCancelled && service._id && (
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => onCancelService(service)}
                          title="Cancel Client Order & Record Reason"
                          className="px-3 py-2 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/25 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Ban size={13} /> Cancel Order
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SAVED DOCUMENTS / INVOICE HISTORY SECTION */}
            <div className="mt-6 border-t border-border/50 pt-4">
              <h4 className="font-bold text-white text-sm mb-3 flex items-center gap-2">
                <FileText size={16} className="text-accent shrink-0" /> Saved Documents & Invoices
              </h4>

              {loadingDocs ? (
                <div className="text-xs text-gray-400">Loading documents...</div>
              ) : documents.length === 0 ? (
                <div className="text-xs text-gray-500 italic p-4 bg-surface border border-border rounded-lg">No documents generated yet for this client.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs bg-surface border border-border rounded-lg overflow-hidden">
                    <thead className="bg-background text-gray-400 uppercase">
                      <tr>
                        <th className="p-3">Invoice No</th>
                        <th className="p-3">Date</th>
                        <th className="p-3">Template</th>
                        <th className="p-3">Total Amount</th>
                        <th className="p-3 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {documents.map((doc) => (
                        <tr key={doc._id} className="hover:bg-white/[0.02]">
                          <td className="p-3 text-white font-medium">{doc.invoiceNo}</td>
                          <td className="p-3 text-gray-300">{doc.date}</td>
                          <td className="p-3 text-gray-400 capitalize">{doc.templateType.replace('_', ' ')}</td>
                          <td className="p-3 text-emerald-400 font-bold">₹{doc.totalAmount?.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-3 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleViewPDF(doc)}
                                disabled={viewingDocId === doc._id}
                                className="text-primary hover:underline font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                              >
                                {viewingDocId === doc._id ? (
                                  <>
                                    <Loader2 size={12} className="animate-spin shrink-0" /> Loading...
                                  </>
                                ) : (
                                  <>
                                    <FileText size={12} className="shrink-0" /> View PDF
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDocument(doc._id)}
                                disabled={deletingDocId === doc._id}
                                title="Delete Document"
                                className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors disabled:opacity-50 shrink-0"
                              >
                                {deletingDocId === doc._id ? <Loader2 size={14} className="animate-spin shrink-0" /> : <Trash2 size={14} className="shrink-0" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* CALL HISTORY SECTION */}
            <div className="mt-6 border-t border-border/50 pt-4">
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-bold text-white text-sm flex items-center gap-2">
                  <Phone size={16} className="text-primary shrink-0" /> Call History
                </h4>
                <button
                  type="button"
                  onClick={() => setIsLogCallOpen((prev) => !prev)}
                  className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Plus size={14} className="shrink-0" /> Log Call
                </button>
              </div>

              {/* Inline Form */}
              {isLogCallOpen && (
                <form onSubmit={handleLogCall} className="mb-4 p-4 bg-surface border border-primary/30 rounded-xl space-y-3 animate-in fade-in">
                  <div className="flex justify-between items-center pb-2 border-b border-border/50">
                    <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Phone size={14} className="text-primary shrink-0" /> Log New Call for {client.companyName}
                    </span>
                    <button
                      type="button"
                      onClick={() => { setIsLogCallOpen(false); setCallError(''); }}
                      className="text-gray-400 hover:text-white p-1 rounded-lg shrink-0"
                    >
                      <X size={14} className="shrink-0" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1 flex items-center gap-1">
                        <Calendar size={12} className="shrink-0" /> Date
                      </label>
                      <input
                        type="date"
                        required
                        value={callForm.date}
                        onChange={(e) => setCallForm({ ...callForm, date: e.target.value })}
                        className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-gray-400 mb-1 flex items-center gap-1">
                        <Clock size={12} className="shrink-0" /> Duration
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., 15 mins"
                        value={callForm.duration}
                        onChange={(e) => setCallForm({ ...callForm, duration: e.target.value })}
                        className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-gray-400 mb-1 flex items-center gap-1">
                      <FileText size={12} className="shrink-0" /> Notes
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Enter call notes or discussion summary..."
                      value={callForm.notes}
                      onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })}
                      className="w-full bg-background border border-border rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary resize-none"
                    />
                  </div>

                  {callError && (
                    <div className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 px-2.5 py-1.5 rounded-lg">
                      {callError}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => { setIsLogCallOpen(false); setCallError(''); }}
                      className="px-3 py-1.5 bg-background border border-border text-gray-300 hover:text-white rounded-lg text-xs shrink-0"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingCall}
                      className="px-4 py-1.5 bg-primary text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 disabled:opacity-50 hover:bg-primary/90 shrink-0 transition-colors"
                    >
                      {submittingCall ? <Loader2 size={12} className="animate-spin shrink-0" /> : <Plus size={14} className="shrink-0" />}
                      {submittingCall ? 'Saving...' : 'Save Call'}
                    </button>
                  </div>
                </form>
              )}

              {/* Call History Table */}
              {loadingCalls ? (
                <div className="text-xs text-gray-400">Loading call history...</div>
              ) : calls.length === 0 ? (
                <div className="text-xs text-gray-500 italic p-4 bg-surface border border-border rounded-lg">
                  No calls logged yet for this client.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs bg-surface border border-border rounded-lg overflow-hidden">
                    <thead className="bg-background text-gray-400 uppercase">
                      <tr>
                        <th className="p-3">Date</th>
                        <th className="p-3">Duration</th>
                        <th className="p-3">Notes</th>
                        <th className="p-3">Logged By</th>
                        <th className="p-3 text-right whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {calls.map((call) => (
                        <tr key={call._id} className="hover:bg-white/[0.02]">
                          <td className="p-3 text-white font-medium whitespace-nowrap">{call.date}</td>
                          <td className="p-3 text-primary whitespace-nowrap font-medium">{call.duration}</td>
                          <td className="p-3 text-gray-300 break-words">{call.notes}</td>
                          <td className="p-3 text-gray-400 whitespace-nowrap">
                            {call.loggedBy?.name || 'Staff'}
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleDeleteCall(call._id)}
                              disabled={deletingCallId === call._id}
                              title="Delete Call Log"
                              className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors disabled:opacity-50 shrink-0"
                            >
                              {deletingCallId === call._id ? <Loader2 size={14} className="animate-spin shrink-0" /> : <Trash2 size={14} className="shrink-0" />}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </td>
        </tr>
      )}

      {/* PDF Document Viewer Modal */}
      {activePdfModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            window.URL.revokeObjectURL(activePdfModal.url);
            setActivePdfModal(null);
          }}
        >
          <div
            className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-5xl h-[90vh] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <FileText className="w-5 h-5 shrink-0" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    {activePdfModal.invoiceNo}
                  </h3>
                  <p className="text-xs text-gray-400 capitalize">
                    {activePdfModal.templateType?.replace(/_/g, ' ')} • ₹{activePdfModal.totalAmount?.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={activePdfModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-surface hover:bg-white/10 border border-border rounded-lg text-xs font-medium text-gray-300 hover:text-white flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <ExternalLink size={14} className="shrink-0" /> Open in New Tab
                </a>
                <a
                  href={activePdfModal.url}
                  download={`${activePdfModal.invoiceNo || 'invoice'}.pdf`}
                  className="px-3 py-1.5 bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-lg text-xs font-medium text-primary flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <Download size={14} className="shrink-0" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.URL.revokeObjectURL(activePdfModal.url);
                    setActivePdfModal(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors ml-2 shrink-0"
                >
                  <X size={18} className="shrink-0" />
                </button>
              </div>
            </div>

            {/* Embedded PDF iframe */}
            <div className="flex-1 w-full bg-neutral-900">
              <iframe
                src={activePdfModal.url}
                title={`PDF Preview ${activePdfModal.invoiceNo}`}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ClientPortal;
