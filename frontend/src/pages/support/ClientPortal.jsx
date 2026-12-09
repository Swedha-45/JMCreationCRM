import { useState, useEffect, useMemo } from 'react';
import api from '../../api/axios';
import {
  Building2, User, Mail, Phone, Plus, Search, FileText,
  ChevronDown, ChevronUp, RefreshCw, AlertCircle, Briefcase,
  Clock, IndianRupee, Layers, Calendar, ExternalLink, Download, X, Loader2, Trash2, Pencil, Ban
} from 'lucide-react';
import AddClientModal from './AddClientModal';
import GenerateInvoiceModal from './GenerateInvoiceModal';
import AddServiceModal from './AddServiceModal';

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
  const [interns, setInterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [divisionTab, setDivisionTab] = useState('All Clients');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [filterStatus, setFilterStatus] = useState('all');

  const [expandedClientIds, setExpandedClientIds] = useState(new Set());
  const [deletingClientId, setDeletingClientId] = useState(null);

  // Modal States
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [selectedClientForService, setSelectedClientForService] = useState(null);

  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedClientForInvoice, setSelectedClientForInvoice] = useState(null);
  const [selectedServiceForInvoice, setSelectedServiceForInvoice] = useState(null);
  const [refreshDocsKey, setRefreshDocsKey] = useState(0);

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
      const [clientsRes, internsRes] = await Promise.all([
        api.get('/clients'),
        api.get('/users?role=intern').catch(() => api.get('/users'))
      ]);

      setClients(clientsRes.data?.data || []);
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

  const handleAddClient = async (newClient) => {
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

  const handleDeleteClient = async (clientId) => {
    if (!window.confirm("Are you sure you want to delete this client? All associated documents and call logs will also be permanently deleted.")) {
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

  const openInvoiceModal = (client, service = null, e = null) => {
    if (e) e.stopPropagation();
    setSelectedClientForInvoice(client);
    setSelectedServiceForInvoice(service);
    setIsInvoiceModalOpen(true);
  };

  const getClientFinancials = (client) => {
    const services = Array.isArray(client.services) ? client.services : [];
    const totalAgreed = services.reduce((sum, s) => sum + (Number(s.agreedPrice) || 0), 0);
    const totalPaid = services.reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);
    const totalPending = Math.max(0, totalAgreed - totalPaid);
    return { totalAgreed, totalPaid, totalPending, serviceCount: services.length };
  };

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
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
  }, [clients, searchTerm, divisionTab, categoryFilter, priorityFilter, filterStatus]);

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

      {/* Top Division Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {DIVISION_TABS.map((tab) => {
          const isActive = divisionTab === tab;
          const count =
            tab === 'All Clients'
              ? clients.length
              : clients.filter((c) => (c.division || 'JM Creations') === tab).length;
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

      {/* Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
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
              <tr><td colSpan={5} className="p-8 text-center text-gray-400">No clients match the selected division, category, priority, or search filters.</td></tr>
            ) : filteredClients.map((client) => {
              const isExpanded = expandedClientIds.has(client._id);
              const fin = getClientFinancials(client);
              return (
                <ClientTableRow
                  key={client._id}
                  client={client}
                  fin={fin}
                  interns={interns}
                  isExpanded={isExpanded}
                  refreshDocsKey={refreshDocsKey}
                  onToggleDetails={() => toggleClientDetails(client._id)}
                  onOpenInvoiceModal={(service) => openInvoiceModal(client, service)}
                  onOpenAddService={() => openAddServiceModal(client)}
                  onEditClient={(e) => openEditClientModal(client, e)}
                  onDeleteClient={() => handleDeleteClient(client._id)}
                  onReassignService={(serviceId, userId) => handleReassignService(client._id, serviceId, userId)}
                  onCancelService={(service) => {
                    setCancelOrderTarget({ clientId: client._id, companyName: client.companyName, service });
                    setCancelReasonText(service.cancellationReason || '');
                    setCancelOrderError('');
                  }}
                  isDeletingClient={deletingClientId === client._id}
                />
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modals */}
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

      {isInvoiceModalOpen && (
        <GenerateInvoiceModal
          isOpen={isInvoiceModalOpen}
          onClose={() => {
            setIsInvoiceModalOpen(false);
            setSelectedClientForInvoice(null);
            setSelectedServiceForInvoice(null);
          }}
          client={selectedClientForInvoice}
          service={selectedServiceForInvoice}
          onInvoiceGenerated={() => setRefreshDocsKey((k) => k + 1)}
        />
      )}

      {/* Client Order Cancellation Reason Modal */}
      {cancelOrderTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setCancelOrderTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-rose-500/40 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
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
    </div>
  );
};

const ClientTableRow = ({
  client,
  fin,
  interns = [],
  isExpanded,
  refreshDocsKey,
  onToggleDetails,
  onOpenInvoiceModal,
  onOpenAddService,
  onEditClient,
  onDeleteClient,
  onReassignService,
  onCancelService,
  isDeletingClient,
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
              onClick={(e) => { e.stopPropagation(); onOpenInvoiceModal(null); }}
              title="Generate Invoice (All 5 Templates)"
              className="px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <FileText size={14} className="shrink-0" /> Invoice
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
                onDeleteClient();
              }}
              disabled={isDeletingClient}
              title="Delete Client"
              className="p-1.5 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 hover:text-red-300 hover:bg-red-500/20 text-xs flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isDeletingClient ? <Loader2 size={14} className="animate-spin shrink-0" /> : <Trash2 size={14} className="shrink-0" />}
            </button>
          </div>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bg-background/40">
          <td colSpan="5" className="p-6 border-b border-border">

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

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInvoiceModal(service)}
                        className="flex-1 py-2 bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Generate Invoice
                      </button>
                      {!isCancelled && service._id && (
                        <button
                          type="button"
                          onClick={() => onCancelService(service)}
                          title="Cancel Client Order & Record Reason"
                          className="px-3 py-2 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/25 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Ban size={13} /> Cancel
                        </button>
                      )}
                    </div>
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
          className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            window.URL.revokeObjectURL(activePdfModal.url);
            setActivePdfModal(null);
          }}
        >
          <div
            className="bg-surface border border-border rounded-2xl w-full max-w-5xl h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95"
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
