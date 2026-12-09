import { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  Ticket as TicketIcon,
  Plus,
  AlertCircle,
  Clock,
  CheckCircle2,
  User,
  Layers,
  Image as ImageIcon,
  Trash2,
  Edit3,
  X,
  Loader2,
  Search,
  UserCheck,
  UserPlus,
  FileText,
  ChevronRight,
  Filter
} from 'lucide-react';

const PAGE_OPTIONS = [
  'Client Portal',
  'Invoices & Payments',
  'Workspace Calendar',
  'Video Meetings',
  'Messaging Hub',
  'Project Progress',
  'Overview / Dashboard',
  'Authentication / Login',
  'HR Directory',
  'Contracts',
  'Other',
];

const TYPE_OPTIONS = ['UI Error', 'Technical', 'Logic Bug', 'Feature Request'];

const Tickets = () => {
  const { user } = useAuth();
  const currentUserId = user?._id || user?.id;
  const isDirector = user?.role === 'director';

  // Data States
  const [tickets, setTickets] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter States
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Open' | 'In Progress' | 'Resolved' | 'My Tickets'
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);

  // Forms
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    issuePage: 'Client Portal',
    issueType: 'UI Error',
    assignedTo: '',
    screenshot: '',
  });

  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    issuePage: 'Client Portal',
    issueType: 'UI Error',
    assignedTo: '',
    status: 'Open',
  });

  const [resolutionReport, setResolutionReport] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [quickAssignUserId, setQuickAssignUserId] = useState('');

  // Fetch all tickets & team members
  const fetchAllData = async () => {
    setLoading(true);
    setError('');
    try {
      const [ticketsRes, usersRes] = await Promise.all([
        api.get('/tickets').catch(() => ({ data: { data: [] } })),
        api.get('/users').catch(() => ({ data: { data: [] } })),
      ]);
      setTickets(ticketsRes.data.data || []);
      setTeamMembers(usersRes.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Handle Screenshot Upload (Base64)
  const handleScreenshotChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      alert('File size exceeds 3MB limit.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setCreateForm((prev) => ({ ...prev, screenshot: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  // Create Ticket
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await api.post('/tickets', {
        ...createForm,
        assignedTo: createForm.assignedTo || null,
      });
      setIsCreateOpen(false);
      setCreateForm({
        title: '',
        description: '',
        issuePage: 'Client Portal',
        issueType: 'UI Error',
        assignedTo: '',
        screenshot: '',
      });
      fetchAllData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Claim Ticket (Self-Assignment)
  const handleClaimTicket = async (ticketId) => {
    setActionLoading(true);
    try {
      const res = await api.put(`/tickets/${ticketId}/claim`);
      const updated = res.data.data;
      setTickets((prev) => prev.map((t) => (t._id === ticketId ? updated : t)));
      setSelectedTicket(updated);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to claim ticket.');
    } finally {
      setActionLoading(false);
    }
  };

  // Assign Ticket to a Specific Team Member
  const handleAssignTicket = async (ticketId, assigneeId) => {
    setActionLoading(true);
    try {
      const res = await api.put(`/tickets/${ticketId}/assign`, {
        assignedTo: assigneeId || null,
      });
      const updated = res.data.data;
      setTickets((prev) => prev.map((t) => (t._id === ticketId ? updated : t)));
      setSelectedTicket(updated);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to assign ticket.');
    } finally {
      setActionLoading(false);
    }
  };

  // Resolve Ticket
  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!resolutionReport.trim() || !selectedTicket) return;

    setActionLoading(true);
    try {
      const res = await api.put(`/tickets/${selectedTicket._id}/resolve`, {
        resolutionReport: resolutionReport.trim(),
      });
      const updated = res.data.data;
      setTickets((prev) => prev.map((t) => (t._id === selectedTicket._id ? updated : t)));
      setSelectedTicket(updated);
      setResolutionReport('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to resolve ticket.');
    } finally {
      setActionLoading(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (ticket) => {
    setEditForm({
      title: ticket.title || '',
      description: ticket.description || '',
      issuePage: ticket.issuePage || 'Client Portal',
      issueType: ticket.issueType || 'UI Error',
      assignedTo: ticket.assignedTo?._id || '',
      status: ticket.status || 'Open',
    });
    setIsEditOpen(true);
  };

  // Save Edit Ticket
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setIsSubmitting(true);
    try {
      const res = await api.put(`/tickets/${selectedTicket._id}`, {
        ...editForm,
        assignedTo: editForm.assignedTo || null,
      });
      const updated = res.data.data;
      setTickets((prev) => prev.map((t) => (t._id === selectedTicket._id ? updated : t)));
      setSelectedTicket(updated);
      setIsEditOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update ticket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Ticket (Director Only)
  const handleDeleteTicket = async (ticketId) => {
    if (!window.confirm('Are you sure you want to delete this ticket? This action cannot be undone.')) {
      return;
    }

    setActionLoading(true);
    try {
      await api.delete(`/tickets/${ticketId}`);
      setTickets((prev) => prev.filter((t) => t._id !== ticketId));
      setIsDetailsOpen(false);
      setSelectedTicket(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete ticket.');
    } finally {
      setActionLoading(false);
    }
  };

  // Badge Color Helpers
  const getTypeBadgeColor = (type) => {
    switch (type) {
      case 'UI Error':
        return 'text-purple-400 bg-purple-500/10 border-purple-500/20';
      case 'Technical':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      case 'Logic Bug':
        return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'Feature Request':
        return 'text-teal-400 bg-teal-500/10 border-teal-500/20';
      default:
        return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Open':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 border border-red-500/30 text-red-400">
            <AlertCircle size={12} /> Open
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <Clock size={12} /> In Progress
          </span>
        );
      case 'Resolved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <CheckCircle2 size={12} /> Resolved
          </span>
        );
      default:
        return null;
    }
  };

  // Filter & Search Logic
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Search
      const matchesSearch =
        t.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.ticketNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.issuePage?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.assignedTo?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.raisedBy?.name?.toLowerCase().includes(searchQuery.toLowerCase());

      // Status
      let matchesStatus = true;
      if (statusFilter === 'Open') matchesStatus = t.status === 'Open';
      else if (statusFilter === 'In Progress') matchesStatus = t.status === 'In Progress';
      else if (statusFilter === 'Resolved') matchesStatus = t.status === 'Resolved';
      else if (statusFilter === 'My Tickets') matchesStatus = t.assignedTo?._id === currentUserId;

      // Type
      const matchesType = typeFilter === 'All' || t.issueType === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [tickets, searchQuery, statusFilter, typeFilter, currentUserId]);

  // Counts
  const countOpen = tickets.filter((t) => t.status === 'Open').length;
  const countInProgress = tickets.filter((t) => t.status === 'In Progress').length;
  const countResolved = tickets.filter((t) => t.status === 'Resolved').length;
  const countMyTickets = tickets.filter((t) => t.assignedTo?._id === currentUserId).length;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <TicketIcon className="text-primary" size={28} /> Support Tickets
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Browse and resolve issues one by one, assign engineers, and submit resolution reports.
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-medium text-sm rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all cursor-pointer"
        >
          <Plus size={18} /> Raise Ticket
        </button>
      </div>

      {/* Filter Tabs Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: 'All Tickets', val: 'All', count: tickets.length },
            { label: 'Open', val: 'Open', count: countOpen, dot: 'bg-red-400' },
            { label: 'In Progress', val: 'In Progress', count: countInProgress, dot: 'bg-amber-400' },
            { label: 'Resolved', val: 'Resolved', count: countResolved, dot: 'bg-emerald-400' },
            { label: 'Assigned to Me', val: 'My Tickets', count: countMyTickets, dot: 'bg-primary' },
          ].map((tab) => (
            <button
              key={tab.val}
              onClick={() => setStatusFilter(tab.val)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === tab.val
                  ? 'bg-primary text-white shadow-md shadow-primary/20'
                  : 'bg-surface hover:bg-surface/80 text-gray-400 hover:text-white border border-border'
              }`}
            >
              {tab.dot && <span className={`w-2 h-2 rounded-full ${tab.dot}`} />}
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  statusFilter === tab.val ? 'bg-white/20 text-white' : 'bg-background text-gray-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Type Filter Dropdown */}
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-gray-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 bg-surface border border-border rounded-xl text-xs text-gray-200 focus:outline-none focus:border-primary"
          >
            <option value="All">All Categories</option>
            {TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative w-full">
        <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
        <input
          type="text"
          placeholder="Search tickets by ID (e.g. TKT-1024), title, issue page, or assignee..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
        />
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl flex items-center justify-between text-xs">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-400 hover:text-white">✕</button>
        </div>
      )}

      {/* ======================================================== */}
      {/* TICKETS LIST (DISPLAYED ONE BY ONE) */}
      {/* ======================================================== */}
      {loading ? (
        <div className="h-64 flex flex-col items-center justify-center text-primary gap-3">
          <Loader2 className="animate-spin" size={36} />
          <p className="text-xs text-gray-400">Loading support tickets...</p>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-surface/40 border border-border rounded-2xl p-12 text-center flex flex-col items-center justify-center">
          <TicketIcon size={36} className="text-gray-600 mb-3" />
          <h3 className="text-base font-semibold text-white">No tickets found</h3>
          <p className="text-xs text-gray-400 mt-1 max-w-sm">
            {searchQuery
              ? `No tickets match "${searchQuery}". Try clearing search.`
              : `There are currently no tickets in the ${statusFilter} category.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredTickets.map((ticket) => {
            const isAssignedToMe = ticket.assignedTo?._id === currentUserId;

            return (
              <div
                key={ticket._id}
                onClick={() => {
                  setSelectedTicket(ticket);
                  setQuickAssignUserId(ticket.assignedTo?._id || '');
                  setIsDetailsOpen(true);
                }}
                className="group p-5 bg-surface/90 hover:bg-surface border border-border hover:border-primary/50 rounded-2xl transition-all cursor-pointer shadow-md hover:shadow-xl"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: ID, Title, Description, Badges */}
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Ticket Number */}
                      <span className="font-mono text-xs font-bold text-primary px-2.5 py-0.5 bg-primary/10 border border-primary/20 rounded-md">
                        {ticket.ticketNumber || 'TKT-????'}
                      </span>

                      {/* Status Badge */}
                      {getStatusBadge(ticket.status)}

                      {/* Type Badge */}
                      <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${getTypeBadgeColor(ticket.issueType)}`}>
                        {ticket.issueType}
                      </span>

                      {/* Issue Page Badge */}
                      <span className="text-[11px] text-gray-400 bg-background px-2.5 py-0.5 rounded border border-border flex items-center gap-1">
                        <Layers size={12} className="text-primary" /> {ticket.issuePage}
                      </span>

                      {/* Screenshot Attached */}
                      {ticket.screenshot && (
                        <span className="text-[11px] text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20 flex items-center gap-1">
                          <ImageIcon size={12} /> Image
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="text-base font-semibold text-white group-hover:text-primary transition-colors">
                      {ticket.title}
                    </h3>

                    {/* Description preview */}
                    <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Right Column: People, Date & Details Arrow */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-border/60 shrink-0">
                    {/* People Info */}
                    <div className="flex items-center gap-5 text-xs text-gray-400">
                      {/* Assigned To */}
                      <div className="min-w-[130px]">
                        <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">
                          Assigned To
                        </span>
                        {ticket.assignedTo ? (
                          <span
                            className={`font-semibold flex items-center gap-1.5 ${
                              isAssignedToMe ? 'text-primary' : 'text-gray-200'
                            }`}
                          >
                            <UserCheck size={14} className="text-teal-400" />
                            {ticket.assignedTo.name}
                            {isAssignedToMe && <span className="text-[10px] text-primary">(You)</span>}
                          </span>
                        ) : (
                          <span className="text-amber-400/80 italic flex items-center gap-1">
                            <Clock size={12} /> Unassigned
                          </span>
                        )}
                      </div>

                      {/* Raised By & Date */}
                      <div>
                        <span className="text-[10px] text-gray-500 uppercase font-semibold block mb-0.5">
                          Raised By
                        </span>
                        <span className="text-gray-200 font-medium flex items-center gap-1">
                          <User size={13} className="text-gray-400" />
                          {ticket.raisedBy?.name || 'User'}
                        </span>
                        <span className="text-[10px] text-gray-500 block">
                          {new Date(ticket.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* View Details Chevron */}
                    <div className="hidden sm:flex items-center text-gray-500 group-hover:text-primary transition-colors">
                      <ChevronRight size={20} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ======================================================== */}
      {/* 1. CREATE TICKET MODAL WITH ASSIGNMENT OPTION */}
      {/* ======================================================== */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-surface border border-border w-full max-w-lg rounded-2xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center p-5 border-b border-border sticky top-0 bg-surface z-10">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Plus size={18} className="text-primary" /> Raise Support Ticket
              </h2>
              <button onClick={() => setIsCreateOpen(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Ticket Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Invoices page fails to download PDF"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs placeholder-gray-500 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Issue Page</label>
                  <select
                    value={createForm.issuePage}
                    onChange={(e) => setCreateForm({ ...createForm, issuePage: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  >
                    {PAGE_OPTIONS.map((page) => (
                      <option key={page} value={page}>
                        {page}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-1">Issue Type</label>
                  <select
                    value={createForm.issueType}
                    onChange={(e) => setCreateForm({ ...createForm, issueType: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  >
                    {TYPE_OPTIONS.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ASSIGNMENT OPTION ON CREATION */}
              <div>
                <label className="block text-xs text-gray-300 font-semibold mb-1 flex items-center gap-1.5">
                  <UserPlus size={14} className="text-primary" /> Assign To (Optional)
                </label>
                <select
                  value={createForm.assignedTo}
                  onChange={(e) => setCreateForm({ ...createForm, assignedTo: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                >
                  <option value="">Leave Unassigned (Open for Claim)</option>
                  {teamMembers.map((member) => (
                    <option key={member._id} value={member._id}>
                      {member.name} ({member.role})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-500 mt-1">
                  Selecting an assignee will automatically mark this ticket as "In Progress".
                </p>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Issue Description</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Describe the bug, steps to reproduce, or feature..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs placeholder-gray-500 focus:outline-none focus:border-primary leading-relaxed"
                />
              </div>

              {/* Screenshot Upload */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Screenshot (Optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleScreenshotChange}
                  className="w-full text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-medium file:bg-background file:text-gray-300 hover:file:bg-white/5 cursor-pointer"
                />
                {createForm.screenshot && (
                  <div className="mt-2 relative inline-block border border-border rounded-lg overflow-hidden max-h-36">
                    <img src={createForm.screenshot} alt="Preview" className="max-h-36 object-contain" />
                    <button
                      type="button"
                      onClick={() => setCreateForm({ ...createForm, screenshot: '' })}
                      className="absolute top-1 right-1 p-1 bg-red-600 rounded-full text-white hover:bg-red-700 cursor-pointer"
                      title="Remove screenshot"
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-border flex justify-end gap-3 sticky bottom-0 bg-surface">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs text-gray-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-primary hover:bg-primary/90 text-white font-medium text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. TICKET DETAILS MODAL WITH REASSIGNMENT OPTION */}
      {/* ======================================================== */}
      {isDetailsOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-surface border border-border w-full max-w-xl rounded-2xl shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="p-5 border-b border-border flex items-center justify-between sticky top-0 bg-surface z-10">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-bold text-primary px-2.5 py-1 bg-primary/10 border border-primary/20 rounded-lg">
                  {selectedTicket.ticketNumber || 'TKT-????'}
                </span>
                {getStatusBadge(selectedTicket.status)}
                <span className={`px-2 py-0.5 rounded border text-xs ${getTypeBadgeColor(selectedTicket.issueType)}`}>
                  {selectedTicket.issueType}
                </span>
              </div>
              <button
                onClick={() => {
                  setIsDetailsOpen(false);
                  setSelectedTicket(null);
                }}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {/* Title & Metadata */}
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight leading-snug">
                  {selectedTicket.title}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-400">
                  <span className="flex items-center gap-1 bg-background px-2.5 py-0.5 rounded border border-border">
                    <Layers size={13} className="text-primary" /> {selectedTicket.issuePage}
                  </span>
                  <span>•</span>
                  <span>
                    Raised by <strong className="text-gray-200">{selectedTicket.raisedBy?.name || 'User'}</strong>
                  </span>
                  <span>•</span>
                  <span>{new Date(selectedTicket.createdAt).toLocaleString()}</span>
                </div>
              </div>

              {/* Description */}
              <div className="p-4 bg-background/80 border border-border rounded-xl">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Description</p>
                <p className="text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">
                  {selectedTicket.description}
                </p>
              </div>

              {/* Screenshot */}
              {selectedTicket.screenshot && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <ImageIcon size={14} className="text-primary" /> Screenshot Attached
                  </p>
                  <div className="border border-border rounded-xl overflow-hidden bg-black/40 p-2 flex items-center justify-center max-h-72">
                    <img
                      src={selectedTicket.screenshot}
                      alt="Bug attachment"
                      className="max-h-64 object-contain rounded-lg"
                    />
                  </div>
                </div>
              )}

              {/* ASSIGNMENT CONTROL BOX */}
              <div className="p-4 bg-background border border-border rounded-xl space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="text-gray-500 block mb-0.5">Currently Assigned To</span>
                    <span className="font-semibold text-sm text-white flex items-center gap-1.5">
                      {selectedTicket.assignedTo ? (
                        <>
                          <UserCheck size={16} className="text-teal-400" />
                          {selectedTicket.assignedTo.name} ({selectedTicket.assignedTo.role})
                        </>
                      ) : (
                        <span className="text-amber-400/90 italic">Unassigned (Open for claims)</span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Assignment / Reassignment Dropdown (Available for Director or Team) */}
                <div className="pt-2 border-t border-border flex flex-col sm:flex-row items-start sm:items-center gap-2">
                  <select
                    value={quickAssignUserId}
                    onChange={(e) => setQuickAssignUserId(e.target.value)}
                    className="flex-1 px-3 py-1.5 bg-surface border border-border rounded-lg text-xs text-white focus:outline-none focus:border-primary"
                  >
                    <option value="">-- Choose team member to assign --</option>
                    {teamMembers.map((m) => (
                      <option key={m._id} value={m._id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAssignTicket(selectedTicket._id, quickAssignUserId)}
                    disabled={actionLoading || !quickAssignUserId}
                    className="px-3.5 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    {actionLoading ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
                    Assign
                  </button>
                </div>
              </div>

              {/* Resolution Report (if Resolved) */}
              {selectedTicket.status === 'Resolved' && (
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2 animate-in fade-in">
                  <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 size={16} /> Resolved by {selectedTicket.resolvedBy?.name || 'Team Member'}
                    </span>
                    <span className="text-[11px] text-gray-400">
                      {new Date(selectedTicket.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-emerald-500/20">
                    <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider mb-1">Resolution Report</p>
                    <p className="text-xs text-gray-200 whitespace-pre-wrap leading-relaxed">
                      {selectedTicket.resolutionReport || 'Issue resolved.'}
                    </p>
                  </div>
                </div>
              )}

              {/* ACTION: Claim Ticket (If status === 'Open' and unassigned) */}
              {selectedTicket.status === 'Open' && !selectedTicket.assignedTo && (
                <div>
                  <button
                    type="button"
                    onClick={() => handleClaimTicket(selectedTicket._id)}
                    disabled={actionLoading}
                    className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />}
                    Claim This Ticket Myself
                  </button>
                </div>
              )}

              {/* ACTION: Resolve Ticket Form (If status === 'In Progress' and assigned to current user or Director) */}
              {selectedTicket.status === 'In Progress' &&
                (selectedTicket.assignedTo?._id === currentUserId || isDirector) && (
                  <form onSubmit={handleResolveSubmit} className="pt-3 border-t border-border space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-emerald-400 mb-1 flex items-center gap-1.5">
                        <FileText size={14} /> Resolution Report (Required to complete ticket)
                      </label>
                      <textarea
                        rows="3"
                        required
                        placeholder="Explain root cause, bug fix, or changes made to resolve this issue..."
                        value={resolutionReport}
                        onChange={(e) => setResolutionReport(e.target.value)}
                        className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs placeholder-gray-500 focus:outline-none focus:border-emerald-500 leading-relaxed"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={actionLoading || !resolutionReport.trim()}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-40"
                    >
                      {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      Mark Ticket as Resolved
                    </button>
                  </form>
                )}
            </div>

            {/* Bottom Actions */}
            <div className="p-4 border-t border-border bg-background/50 flex items-center justify-between gap-3 sticky bottom-0">
              {isDirector ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(selectedTicket)}
                    className="px-3 py-1.5 bg-surface hover:bg-surface/80 border border-border text-gray-200 text-xs rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTicket(selectedTicket._id)}
                    disabled={actionLoading}
                    className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => {
                  setIsDetailsOpen(false);
                  setSelectedTicket(null);
                }}
                className="px-4 py-1.5 bg-surface border border-border text-gray-300 hover:text-white text-xs rounded-lg cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. EDIT TICKET MODAL WITH ASSIGNEE OPTION */}
      {/* ======================================================== */}
      {isEditOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-surface border border-border w-full max-w-lg rounded-2xl shadow-2xl my-auto">
            <div className="flex justify-between items-center p-5 border-b border-border">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit3 size={18} className="text-primary" /> Edit Ticket ({selectedTicket.ticketNumber})
              </h2>
              <button onClick={() => setIsEditOpen(false)} className="text-gray-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Issue Page</label>
                  <select
                    value={editForm.issuePage}
                    onChange={(e) => setEditForm({ ...editForm, issuePage: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  >
                    {PAGE_OPTIONS.map((page) => (
                      <option key={page} value={page}>
                        {page}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-gray-400 mb-1">Issue Type</label>
                  <select
                    value={editForm.issueType}
                    onChange={(e) => setEditForm({ ...editForm, issueType: e.target.value })}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                  >
                    {TYPE_OPTIONS.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Assigned To in Edit Form */}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Assigned Engineer</label>
                <select
                  value={editForm.assignedTo}
                  onChange={(e) => setEditForm({ ...editForm, assignedTo: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                >
                  <option value="">Unassigned</option>
                  {teamMembers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-400 mb-1">Description</label>
                <textarea
                  rows="3"
                  required
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-white text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div className="pt-4 border-t border-border flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 py-2 text-xs text-gray-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-primary hover:bg-primary/90 text-white font-medium text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tickets;
