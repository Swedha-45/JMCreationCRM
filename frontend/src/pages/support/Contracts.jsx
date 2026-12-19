import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  FileText,
  Eye,
  Download,
  CheckCircle2,
  Clock,
  Search,
  Plus,
  ShieldCheck,
  AlertTriangle,
  PenTool,
  Upload,
  Lock,
  Link2,
  Check,
  X,
  FileEdit,
  Send,
  Trash2,
  Loader2,
  Receipt,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { LIQUID_EASE } from '../../utils/motion';

const DOCUMENT_TYPES = ['NDA', 'MSA', 'Handover'];

const STATUS_STYLES = {
  Signed: {
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    icon: CheckCircle2,
  },
  'Pending Sign': {
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25 cursor-pointer',
    icon: Clock,
  },
  Draft: {
    badge: 'bg-slate-500/15 text-gray-300 border-slate-500/30',
    icon: FileEdit,
  },
};

const DOC_TYPE_STYLES = {
  NDA: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  MSA: 'bg-primary/15 text-primary border-primary/30',
  Handover: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
};

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

const Contracts = () => {
  const { user } = useAuth();
  const isDirector = user?.role === 'director';
  const shouldReduceMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState('contracts'); // 'contracts' | 'approvals'
  const [contracts, setContracts] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Upload New Contract Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    clientId: '',
    clientName: '',
    documentType: 'NDA',
    file: null,
    fileName: '',
    requiresESignature: true,
    expiresAt: '',
  });

  // View/Download & Sign & Delete States
  const [viewContract, setViewContract] = useState(null);
  const [signContract, setSignContract] = useState(null);
  const [signatureTyped, setSignatureTyped] = useState('');
  const [isSigning, setIsSigning] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [copiedLinkId, setCopiedLinkId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Accountant -> Director Invoice Approvals State
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [loadingApprovals, setLoadingApprovals] = useState(false);
  const [approvalsError, setApprovalsError] = useState('');
  const [selectedApprovalInvoice, setSelectedApprovalInvoice] = useState(null);
  const [approvalPdfUrl, setApprovalPdfUrl] = useState('');
  const [loadingApprovalPdf, setLoadingApprovalPdf] = useState(false);
  const [approvingInvoiceId, setApprovingInvoiceId] = useState(null);
  const [lastApprovedInvoice, setLastApprovedInvoice] = useState(null);
  const [rejectTargetInvoice, setRejectTargetInvoice] = useState(null);
  const [rejectReasonText, setRejectReasonText] = useState('');
  const [rejectErrorMsg, setRejectErrorMsg] = useState('');
  const [rejectingInvoice, setRejectingInvoice] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [contractsRes, clientsRes] = await Promise.all([
        api.get('/contracts'),
        api.get('/clients').catch(() => ({ data: { data: [] } })),
      ]);
      setContracts(contractsRes.data?.data || []);
      setClients(clientsRes.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch contracts:', err);
      setError(err.response?.data?.message || 'Failed to load contracts from database.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPendingApprovals = useCallback(async () => {
    if (!isDirector) return;
    setLoadingApprovals(true);
    setApprovalsError('');
    try {
      const res = await api.get('/accounts/approvals');
      setPendingApprovals(res.data?.data || []);
    } catch (err) {
      setApprovalsError(err.response?.data?.message || 'Failed to load pending invoice approvals.');
    } finally {
      setLoadingApprovals(false);
    }
  }, [isDirector]);

  useEffect(() => {
    fetchData();
    fetchPendingApprovals();
  }, [fetchData, fetchPendingApprovals]);

  useEffect(() => {
    if (activeTab === 'approvals') {
      fetchPendingApprovals();
    }
  }, [activeTab, fetchPendingApprovals]);

  // Fetch PDF preview whenever Director opens an invoice approval modal
  useEffect(() => {
    let objectUrl = '';
    const loadPdf = async () => {
      if (!selectedApprovalInvoice?._id) {
        setApprovalPdfUrl('');
        return;
      }
      setLoadingApprovalPdf(true);
      try {
        const res = await api.get(`/documents/${selectedApprovalInvoice._id}/pdf`, {
          responseType: 'blob',
        });
        const blob = new Blob([res.data], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
        setApprovalPdfUrl(objectUrl);
      } catch {
        setApprovalPdfUrl('');
      } finally {
        setLoadingApprovalPdf(false);
      }
    };
    loadPdf();
    return () => {
      if (objectUrl) window.URL.revokeObjectURL(objectUrl);
    };
  }, [selectedApprovalInvoice]);

  // Derived Top Metrics strictly from DB contracts
  const metrics = useMemo(() => {
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const totalActive = contracts.filter((c) => c.status === 'Signed').length;
    const pendingSignatures = contracts.filter((c) => c.status === 'Pending Sign').length;
    const expiringSoon = contracts.filter((c) => {
      if (!c.expiresAt) return false;
      const diff = new Date(c.expiresAt).getTime() - now;
      return diff >= 0 && diff <= thirtyDaysMs;
    }).length;
    return { totalActive, pendingSignatures, expiringSoon };
  }, [contracts]);

  // Filtered Contracts
  const filteredContracts = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return contracts.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (c.contractNumber || '').toLowerCase().includes(q) ||
        (c.clientName || '').toLowerCase().includes(q) ||
        (c.documentType || '').toLowerCase().includes(q)
      );
    });
  }, [contracts, searchTerm, statusFilter]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Director Approves & Stamps Accountant Invoice
  const handleApproveInvoice = async (inv) => {
    if (!isDirector || !inv?._id) return;
    setApprovingInvoiceId(inv._id);
    setApprovalsError('');
    try {
      const res = await api.put(`/accounts/invoices/${inv._id}/approve`);
      const signedInv = res.data?.data || inv;
      setLastApprovedInvoice(signedInv);
      setSelectedApprovalInvoice(null);
      await fetchPendingApprovals();
      showToast(`Invoice ${signedInv.invoiceNo} approved and digitally stamped!`);
    } catch (err) {
      setApprovalsError(err.response?.data?.message || 'Failed to approve & stamp invoice.');
    } finally {
      setApprovingInvoiceId(null);
    }
  };

  // Director Rejects Invoice with Reason
  const handleConfirmRejectInvoice = async (e) => {
    e.preventDefault();
    if (!isDirector || !rejectTargetInvoice?._id) return;
    if (!rejectReasonText.trim()) {
      setRejectErrorMsg('Please enter a reason for rejection.');
      return;
    }

    setRejectingInvoice(true);
    setRejectErrorMsg('');
    try {
      await api.put(`/accounts/invoices/${rejectTargetInvoice._id}/reject`, {
        reason: rejectReasonText.trim(),
      });
      const rejectedNo = rejectTargetInvoice.invoiceNo;
      setRejectTargetInvoice(null);
      setSelectedApprovalInvoice(null);
      setRejectReasonText('');
      await fetchPendingApprovals();
      showToast(`Invoice ${rejectedNo} rejected and returned to Accountant.`);
    } catch (err) {
      setRejectErrorMsg(err.response?.data?.message || 'Failed to reject invoice.');
    } finally {
      setRejectingInvoice(false);
    }
  };

  const handleDownloadSignedInvoicePdf = async (inv) => {
    if (!inv?._id) return;
    try {
      const res = await api.get(`/documents/${inv._id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SIGNED_${inv.invoiceNo || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to download signed PDF.');
    }
  };

  // Upload New Contract -> MongoDB
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadForm.clientName.trim() && !uploadForm.clientId) return;

    setIsUploading(true);
    try {
      let fileData = '';
      if (uploadForm.file) {
        if (uploadForm.file.size > 4 * 1024 * 1024) {
          alert('File must be smaller than 4 MB.');
          setIsUploading(false);
          return;
        }
        fileData = await readFileAsDataUrl(uploadForm.file);
      }

      const res = await api.post('/contracts', {
        clientId: uploadForm.clientId || null,
        clientName: uploadForm.clientName.trim(),
        documentType: uploadForm.documentType,
        fileName: uploadForm.fileName,
        fileData,
        requiresESignature: uploadForm.requiresESignature,
        expiresAt: uploadForm.expiresAt || null,
      });

      const created = res.data?.data;
      if (created) {
        setContracts((prev) => [created, ...prev]);
        showToast(
          created.status === 'Pending Sign'
            ? `${created.contractNumber} saved and ready for E-Signature.`
            : `${created.contractNumber} saved as Draft.`
        );
      }

      setUploadForm({
        clientId: '',
        clientName: '',
        documentType: 'NDA',
        file: null,
        fileName: '',
        requiresESignature: true,
        expiresAt: '',
      });
      setIsUploadOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save contract.');
    } finally {
      setIsUploading(false);
    }
  };

  // Mark as Signed -> MongoDB
  const handleMarkAsSigned = async () => {
    if (!signContract) return;
    setIsSigning(true);
    try {
      const res = await api.put(`/contracts/${signContract._id}/sign`, {
        signedBy: signatureTyped.trim() || signContract.clientName,
      });
      const updated = res.data?.data;
      setContracts((prev) =>
        prev.map((c) => (c._id === signContract._id ? updated || { ...c, status: 'Signed', lockedInVault: true } : c))
      );
      showToast(
        `${signContract.contractNumber} marked as Signed! Document locked in vault and project moved to Active.`
      );
      setSignContract(null);
      setSignatureTyped('');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to mark contract as signed.');
    } finally {
      setIsSigning(false);
    }
  };

  // Explicit User Delete -> MongoDB
  const handleDeleteContract = async (contract, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Delete contract ${contract.contractNumber} (${contract.clientName})?`)) {
      return;
    }

    setDeletingId(contract._id);
    try {
      await api.delete(`/contracts/${contract._id}`);
      setContracts((prev) => prev.filter((c) => c._id !== contract._id));
      showToast(`${contract.contractNumber} deleted.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete contract.');
    } finally {
      setDeletingId(null);
    }
  };

  // Copy secure E-Sign link
  const handleCopySecureLink = (contract, e) => {
    if (e) e.stopPropagation();
    const url = `${window.location.origin}/contracts?sign=${contract.contractNumber}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url);
    }
    setCopiedLinkId(contract._id);
    setTimeout(() => setCopiedLinkId(null), 2000);
    showToast(`Secure E-Sign link copied for ${contract.clientName} (${contract.contractNumber}).`);
  };

  // Download document from DB record
  const handleDownloadContract = (contract) => {
    if (contract.fileData) {
      const a = document.createElement('a');
      a.href = contract.fileData;
      a.download = contract.fileName || `${contract.contractNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const content = [
      `JM CREATIONS CRM - CONTRACT VAULT RECORD`,
      `=======================================`,
      `Contract ID:   ${contract.contractNumber}`,
      `Client Name:   ${contract.clientName}`,
      `Document Type: ${contract.documentType}`,
      `Status:        ${contract.status}`,
      `Created Date:  ${new Date(contract.createdAt).toLocaleDateString('en-US')}`,
      contract.signedAt ? `Signed Date:   ${new Date(contract.signedAt).toLocaleDateString('en-US')}` : '',
      `Vault Locked:  ${contract.lockedInVault ? 'Yes (Encrypted Vault)' : 'No'}`,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${contract.contractNumber}_${contract.documentType}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const formatDate = (iso) =>
    iso
      ? new Date(iso).toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        })
      : '--';

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: LIQUID_EASE }}
      className="max-w-7xl mx-auto space-y-6 pb-12 text-white"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
            <ShieldCheck className="text-primary" size={28} />
            Contracts &amp; E-Sign Vault
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Review client contracts and digitally approve &amp; stamp invoices submitted by Accounts.
          </p>
        </div>

        {activeTab === 'contracts' ? (
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold text-sm rounded-xl flex items-center gap-2 shrink-0 shadow-lg shadow-primary/20 transition-all cursor-pointer self-start sm:self-auto"
          >
            <Plus size={18} />
            Upload New Contract
          </button>
        ) : (
          <button
            type="button"
            onClick={fetchPendingApprovals}
            className="px-4 py-2.5 bg-surface border border-border hover:border-primary/40 text-gray-200 font-semibold text-sm rounded-xl flex items-center gap-2 shrink-0 transition-all cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw size={16} className={loadingApprovals ? 'animate-spin text-primary' : 'text-primary'} />
            Refresh Approvals
          </button>
        )}
      </div>

      {/* Top Navigation Tabs: Contracts vs Invoice Approvals */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('contracts')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'contracts'
              ? 'bg-primary text-white shadow-lg shadow-primary/20'
              : 'bg-surface border border-border text-gray-400 hover:text-white'
          }`}
        >
          <FileText size={16} />
          <span>Contracts</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs ${
              activeTab === 'contracts' ? 'bg-white/20 text-white' : 'bg-background text-gray-400'
            }`}
          >
            {contracts.length}
          </span>
        </button>

        {isDirector && (
          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'approvals'
                ? 'bg-primary text-white shadow-lg shadow-primary/20'
                : 'bg-surface border border-border text-gray-400 hover:text-white'
            }`}
          >
            <Receipt size={16} />
            <span>Invoice Approvals</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingApprovals.length > 0
                  ? 'bg-amber-500 text-slate-950'
                  : activeTab === 'approvals'
                  ? 'bg-white/20 text-white'
                  : 'bg-background text-gray-400'
              }`}
            >
              {pendingApprovals.length}
            </span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm flex items-center gap-2.5"
          >
            <CheckCircle2 size={17} className="shrink-0" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TAB CONTENT */}
      <AnimatePresence mode="wait">
        {activeTab === 'contracts' ? (
          <motion.div
            key="contracts-tab"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: LIQUID_EASE }}
            className="space-y-6"
          >
            {/* Top Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-surface border border-border rounded-2xl p-6 hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-400">Total Active Contracts</span>
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
                    <ShieldCheck size={20} />
                  </div>
                </div>
                <p className="text-3xl font-bold text-white">{metrics.totalActive}</p>
                <p className="text-xs text-gray-500 mt-1.5">Signed &amp; locked in the vault</p>
              </div>

              <div className="bg-surface border border-border rounded-2xl p-6 hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-400">Pending Signatures</span>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
                    <PenTool size={20} />
                  </div>
                </div>
                <p className="text-3xl font-bold text-white">{metrics.pendingSignatures}</p>
                <p className="text-xs text-gray-500 mt-1.5">Click any Pending Sign row to sign</p>
              </div>

              <div className="bg-surface border border-border rounded-2xl p-6 hover:border-primary/40 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-gray-400">Expiring Soon</span>
                  <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
                    <AlertTriangle size={20} />
                  </div>
                </div>
                <p className="text-3xl font-bold text-white">{metrics.expiringSoon}</p>
                <p className="text-xs text-gray-500 mt-1.5">Agreements expiring within 30 days</p>
              </div>
            </div>

            {/* Search & Status Filters */}
            <div className="bg-surface border border-border rounded-2xl shadow-xl overflow-hidden">
              <div className="p-4 border-b border-border flex flex-col sm:flex-row gap-3 justify-between sm:items-center bg-background/50">
                <div className="relative w-full sm:w-80">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
                    size={16}
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search contract ID, client, or type..."
                    className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {['All', 'Signed', 'Pending Sign', 'Draft'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        statusFilter === st
                          ? 'bg-primary/20 text-primary border border-primary/40'
                          : 'bg-surface border border-border text-gray-400 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Contract Cards (< md) */}
              <div className="md:hidden divide-y divide-border">
                {loading ? (
                  <div className="p-8 text-center text-gray-400 text-sm">
                    <Loader2 size={18} className="animate-spin inline mr-2 text-primary" />
                    Loading contracts...
                  </div>
                ) : filteredContracts.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 text-sm">
                    {contracts.length === 0
                      ? 'No contracts uploaded yet. Click "Upload New Contract" to add your first agreement.'
                      : 'No contracts match your search or status filter.'}
                  </div>
                ) : (
                  filteredContracts.map((contract) => {
                    const statusMeta = STATUS_STYLES[contract.status] || STATUS_STYLES.Draft;
                    const StatusIcon = statusMeta.icon;
                    const docBadge = DOC_TYPE_STYLES[contract.documentType] || DOC_TYPE_STYLES.NDA;
                    const isPendingSign = contract.status === 'Pending Sign';

                    return (
                      <div key={contract._id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-primary font-semibold">
                              {contract.contractNumber}
                            </p>
                            <h3 className="text-sm font-bold text-white truncate mt-0.5">
                              {contract.clientName}
                            </h3>
                            <p className="text-[11px] text-gray-400 mt-0.5">
                              Created {formatDate(contract.createdAt)}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${statusMeta.badge}`}
                          >
                            <StatusIcon size={12} />
                            {contract.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${docBadge}`}>
                            {contract.documentType}
                          </span>
                          {contract.lockedInVault && (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <Lock size={10} /> Locked in Vault
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                          {isPendingSign && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSignContract(contract);
                                  setSignatureTyped('');
                                }}
                                className="flex-1 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <PenTool size={13} /> Sign
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleCopySecureLink(contract, e)}
                                className="p-2 text-gray-400 hover:text-primary bg-background border border-border rounded-xl cursor-pointer"
                                title="Copy Secure E-Sign Link"
                              >
                                {copiedLinkId === contract._id ? (
                                  <Check size={15} className="text-emerald-400" />
                                ) : (
                                  <Link2 size={15} />
                                )}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setViewContract(contract)}
                            className="flex-1 px-3 py-2 text-gray-200 bg-background border border-border rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Eye size={14} className="text-primary" /> View
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteContract(contract, e)}
                            disabled={deletingId === contract._id}
                            className="p-2 text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === contract._id ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : (
                              <Trash2 size={15} />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Data Table (Desktop >= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[700px]">
                  <thead className="bg-background text-gray-400 text-xs uppercase border-b border-border">
                    <tr>
                      <th className="p-4 font-semibold whitespace-nowrap">Contract ID</th>
                      <th className="p-4 font-semibold">Client Name</th>
                      <th className="p-4 font-semibold whitespace-nowrap">Document Type</th>
                      <th className="p-4 font-semibold whitespace-nowrap">Status</th>
                      <th className="p-4 font-semibold whitespace-nowrap">Created Date</th>
                      <th className="p-4 font-semibold text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="p-10 text-center text-gray-400">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 size={18} className="animate-spin text-primary" />
                            Loading contracts...
                          </div>
                        </td>
                      </tr>
                    ) : filteredContracts.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-10 text-center text-gray-400">
                          {contracts.length === 0
                            ? 'No contracts uploaded yet. Click "Upload New Contract" to add your first agreement.'
                            : 'No contracts match your search or status filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredContracts.map((contract) => {
                        const statusMeta = STATUS_STYLES[contract.status] || STATUS_STYLES.Draft;
                        const StatusIcon = statusMeta.icon;
                        const docBadge =
                          DOC_TYPE_STYLES[contract.documentType] || DOC_TYPE_STYLES.NDA;
                        const isPendingSign = contract.status === 'Pending Sign';

                        return (
                          <tr
                            key={contract._id}
                            onClick={() => {
                              if (isPendingSign) {
                                setSignContract(contract);
                                setSignatureTyped('');
                              }
                            }}
                            className={`hover:bg-white/[0.025] transition-colors ${
                              isPendingSign ? 'cursor-pointer' : ''
                            }`}
                          >
                            <td className="p-4 font-mono text-primary font-semibold whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <FileText size={15} className="text-primary shrink-0" />
                                <span>{contract.contractNumber}</span>
                              </div>
                            </td>

                            <td className="p-4 font-medium text-white">
                              <div className="flex items-center gap-2">
                                <span>{contract.clientName}</span>
                                {contract.lockedInVault && (
                                  <span
                                    title="Locked in Vault"
                                    className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  >
                                    <Lock size={10} /> Vault
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="p-4 whitespace-nowrap">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${docBadge}`}
                              >
                                {contract.documentType}
                              </span>
                            </td>

                            <td className="p-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (isPendingSign) {
                                    e.stopPropagation();
                                    setSignContract(contract);
                                    setSignatureTyped('');
                                  }
                                }}
                                title={
                                  isPendingSign
                                    ? 'Click to open E-Sign Pad'
                                    : contract.status
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.badge}`}
                              >
                                <StatusIcon size={13} />
                                {contract.status}
                              </button>
                            </td>

                            <td className="p-4 text-gray-400 whitespace-nowrap">
                              {formatDate(contract.createdAt)}
                            </td>

                            <td
                              className="p-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-end gap-2">
                                {isPendingSign && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSignContract(contract);
                                        setSignatureTyped('');
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                    >
                                      <PenTool size={13} /> Sign
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => handleCopySecureLink(contract, e)}
                                      title="Copy Secure E-Sign Link"
                                      className="p-2 text-gray-400 hover:text-primary bg-background border border-border rounded-lg transition-colors cursor-pointer"
                                    >
                                      {copiedLinkId === contract._id ? (
                                        <Check size={15} className="text-emerald-400" />
                                      ) : (
                                        <Link2 size={15} />
                                      )}
                                    </button>
                                  </>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setViewContract(contract)}
                                  title="View / Download Contract"
                                  className="px-3 py-1.5 text-gray-300 hover:text-white bg-background border border-border hover:border-primary/40 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  <Eye size={15} className="text-primary" />
                                  <span>View/Download</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteContract(contract, e)}
                                  disabled={deletingId === contract._id}
                                  title="Delete Contract"
                                  className="p-2 text-red-400 hover:text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  {deletingId === contract._id ? (
                                    <Loader2 size={15} className="animate-spin" />
                                  ) : (
                                    <Trash2 size={15} />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="approvals-tab"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.25, ease: LIQUID_EASE }}
            className="space-y-5"
          >
            {approvalsError && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                {approvalsError}
              </div>
            )}

            {/* Approved Success Banner with Download Signed PDF Link */}
            {lastApprovedInvoice && (
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={20} className="text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Invoice {lastApprovedInvoice.invoiceNo} Approved &amp; Digitally Stamped!
                    </h3>
                    <p className="text-xs text-emerald-200/80 mt-0.5">
                      Director signature and company seal embedded onto the PDF. Accountant has been notified.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownloadSignedInvoicePdf(lastApprovedInvoice)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} /> Download Signed PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastApprovedInvoice(null)}
                    className="p-1.5 text-emerald-300 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* Pending Invoice Approvals Table */}
            <div className="bg-surface border border-border rounded-2xl shadow-xl overflow-hidden">
              <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-background/50">
                <div>
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Receipt size={16} className="text-primary" /> Pending Accountant Invoice Approvals
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Click any row to inspect the invoice, place Director signature &amp; seal, or reject with remarks.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {pendingApprovals.length} Pending
                </span>
              </div>

              {/* Mobile Pending Approval Cards (< md) */}
              <div className="md:hidden divide-y divide-border">
                {loadingApprovals ? (
                  <div className="p-8 text-center text-gray-400 text-sm">
                    <Loader2 size={18} className="animate-spin inline mr-2 text-primary" />
                    Loading pending invoice approvals...
                  </div>
                ) : pendingApprovals.length === 0 ? (
                  <div className="p-10 text-center text-gray-400 text-sm">
                    <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-400/70" />
                    No invoices are waiting for Director approval right now.
                  </div>
                ) : (
                  pendingApprovals.map((inv) => {
                    const accountantName =
                      inv.approvalRequestedBy?.name || inv.createdBy?.name || 'Accountant';
                    return (
                      <div key={inv._id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-primary font-bold">{inv.invoiceNo}</p>
                            <h3 className="text-sm font-bold text-white truncate mt-0.5">
                              {inv.clientId?.companyName || inv.clientName || 'Client'}
                            </h3>
                            <p className="text-[11px] text-gray-400 mt-0.5">
                              {inv.division} • {inv.date}
                            </p>
                          </div>
                          <span className="font-mono font-bold text-white text-sm shrink-0">
                            ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400">
                          Requested by <strong className="text-gray-200">{accountantName}</strong>
                        </p>
                        <div className="flex items-center gap-2 pt-2 border-t border-border/60">
                          <button
                            type="button"
                            onClick={() => setSelectedApprovalInvoice(inv)}
                            className="flex-1 px-3 py-2 rounded-xl bg-primary/15 border border-primary/30 text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <PenTool size={13} /> Preview &amp; Sign
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTargetInvoice(inv);
                              setRejectReasonText('');
                              setRejectErrorMsg('');
                            }}
                            className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <XCircle size={13} /> Reject
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[740px]">
                  <thead className="bg-background text-gray-400 text-xs uppercase border-b border-border">
                    <tr>
                      <th className="p-4 font-semibold">Invoice No</th>
                      <th className="p-4 font-semibold">Client</th>
                      <th className="p-4 font-semibold">Date</th>
                      <th className="p-4 font-semibold text-right">Total Amount</th>
                      <th className="p-4 font-semibold">Accountant Name</th>
                      <th className="p-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loadingApprovals ? (
                      <tr>
                        <td colSpan={6} className="p-10 text-center text-gray-400">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 size={18} className="animate-spin text-primary" />
                            Loading pending invoice approvals...
                          </div>
                        </td>
                      </tr>
                    ) : pendingApprovals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-12 text-center text-gray-400">
                          <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-400/70" />
                          No invoices are waiting for Director approval right now.
                        </td>
                      </tr>
                    ) : (
                      pendingApprovals.map((inv) => {
                        const accountantName =
                          inv.approvalRequestedBy?.name || inv.createdBy?.name || 'Accountant';
                        return (
                          <tr
                            key={inv._id}
                            onClick={() => setSelectedApprovalInvoice(inv)}
                            className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                          >
                            <td className="p-4 font-mono text-primary font-bold whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <FileText size={15} className="text-primary shrink-0" />
                                <span>{inv.invoiceNo}</span>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="font-semibold text-white">
                                {inv.clientId?.companyName || inv.clientName || 'Client'}
                              </div>
                              <div className="text-[11px] text-gray-400">{inv.division}</div>
                            </td>
                            <td className="p-4 text-gray-300 whitespace-nowrap">{inv.date}</td>
                            <td className="p-4 text-right font-mono font-bold text-white whitespace-nowrap">
                              ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="p-4 text-gray-300 whitespace-nowrap">
                              {accountantName}
                            </td>
                            <td
                              className="p-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedApprovalInvoice(inv)}
                                  className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <PenTool size={13} /> Preview &amp; Sign
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTargetInvoice(inv);
                                    setRejectReasonText('');
                                    setRejectErrorMsg('');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle size={13} /> Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 1: UPLOAD NEW CONTRACT */}
      <AnimatePresence>
        {isUploadOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsUploadOpen(false)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <Upload size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Upload New Contract</h2>
                    <p className="text-xs text-gray-400">
                      Attach agreement and save directly to the CRM vault
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Client <span className="text-red-400">*</span>
                  </label>
                  <select
                    required
                    value={uploadForm.clientId}
                    onChange={(e) => {
                      const selected = clients.find((c) => c._id === e.target.value);
                      setUploadForm((prev) => ({
                        ...prev,
                        clientId: e.target.value,
                        clientName: selected?.companyName || '',
                      }));
                    }}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  >
                    <option value="">-- Select Client --</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Document Type <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={uploadForm.documentType}
                      onChange={(e) =>
                        setUploadForm((prev) => ({ ...prev, documentType: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    >
                      {DOCUMENT_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Expiry Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={uploadForm.expiresAt}
                      onChange={(e) =>
                        setUploadForm((prev) => ({ ...prev, expiresAt: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Contract Document (PDF / DOCX)
                  </label>
                  <label className="flex items-center justify-between gap-3 px-4 py-3 bg-background border border-dashed border-border hover:border-primary/60 rounded-xl cursor-pointer transition-colors">
                    <div className="flex items-center gap-2.5 text-sm text-gray-300 min-w-0">
                      <Upload size={16} className="text-primary shrink-0" />
                      <span className="truncate">
                        {uploadForm.fileName || 'Choose a contract file to upload...'}
                      </span>
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        setUploadForm((prev) => ({
                          ...prev,
                          file: file || null,
                          fileName: file ? file.name : '',
                        }));
                      }}
                      className="hidden"
                    />
                    <span className="text-xs font-semibold text-primary shrink-0">
                      Browse
                    </span>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 rounded-xl bg-background border border-border">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Requires E-Signature
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {uploadForm.requiresESignature
                        ? 'Contract will be marked Pending Sign with a secure link'
                        : 'Contract will be saved as a Draft'}
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={uploadForm.requiresESignature}
                      onChange={(e) =>
                        setUploadForm((prev) => ({
                          ...prev,
                          requiresESignature: e.target.checked,
                        }))
                      }
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                  </label>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsUploadOpen(false)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isUploading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                    {isUploading ? 'Saving...' : 'Save Contract'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 2: VIEW / DOWNLOAD CONTRACT */}
      <AnimatePresence>
        {viewContract && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setViewContract(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <FileText size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {viewContract.contractNumber} &bull; {viewContract.documentType}
                    </h2>
                    <p className="text-xs text-gray-400">{viewContract.clientName}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewContract(null)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="bg-background border border-border rounded-xl p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-400">File Name</span>
                    <span className="text-white font-mono text-xs truncate">{viewContract.fileName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status</span>
                    <span className="text-white font-semibold">{viewContract.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Created Date</span>
                    <span className="text-gray-200">{formatDate(viewContract.createdAt)}</span>
                  </div>
                  {viewContract.signedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Signed Date</span>
                      <span className="text-emerald-400 font-medium">{formatDate(viewContract.signedAt)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-400">Vault Status</span>
                    <span className="text-primary font-medium">
                      {viewContract.lockedInVault ? 'Locked in Vault' : 'Unlocked'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setViewContract(null)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadContract(viewContract)}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <Download size={16} />
                    Download Document
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 3: E-SIGN MOCK SIGNATURE PAD */}
      <AnimatePresence>
        {signContract && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSignContract(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <PenTool size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      E-Signature Portal &bull; {signContract.contractNumber}
                    </h2>
                    <p className="text-xs text-gray-400">
                      {signContract.clientName} &mdash; {signContract.documentType}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSignContract(null)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/25 text-xs text-gray-300 flex items-center justify-between gap-3">
                  <span>
                    Send this secure link to <strong className="text-white">{signContract.clientName}</strong> or complete the signature below to lock in the vault.
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleCopySecureLink(signContract, e)}
                    className="px-2.5 py-1.5 rounded-lg bg-surface border border-border text-primary hover:border-primary/50 text-xs font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
                  >
                    <Link2 size={13} />
                    Copy Link
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-2">
                    Authorized Signature Pad
                  </label>
                  <div className="w-full h-36 bg-gray-800/40 border-2 border-dashed border-gray-600 rounded-xl flex flex-col items-center justify-center p-4 text-center">
                    <input
                      type="text"
                      value={signatureTyped}
                      onChange={(e) => setSignatureTyped(e.target.value)}
                      placeholder="Type full name or authorized signature..."
                      className="w-full max-w-xs text-center bg-transparent border-0 border-b border-gray-500/60 focus:border-primary focus:shadow-none rounded-none text-xl italic font-serif text-white placeholder-gray-500 py-2"
                    />
                    <span className="text-[11px] text-gray-400 mt-2">
                      Placeholder Signature Pad &bull; Cryptographically locked upon signing
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setSignContract(null)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSigning}
                    onClick={handleMarkAsSigned}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50 cursor-pointer"
                  >
                    {isSigning ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    {isSigning ? 'Locking...' : 'Mark as Signed'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 4: INVOICE E-SIGN PREVIEW & APPROVAL MODAL */}
      <AnimatePresence>
        {selectedApprovalInvoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedApprovalInvoice(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-white truncate">
                      Invoice E-Sign Preview &bull; {selectedApprovalInvoice.invoiceNo}
                    </h2>
                    <p className="text-xs text-gray-400 truncate">
                      Client: {selectedApprovalInvoice.clientId?.companyName || selectedApprovalInvoice.clientName} &bull; Sent by {selectedApprovalInvoice.approvalRequestedBy?.name || selectedApprovalInvoice.createdBy?.name || 'Accountant'} &bull; ₹{Number(selectedApprovalInvoice.totalAmount || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApprovalInvoice(null)}
                  className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
                {/* Preview Pane + Bottom-Right Highlighted Signature Placeholder */}
                <div className="relative bg-background border border-border rounded-xl overflow-hidden">
                  {loadingApprovalPdf ? (
                    <div className="h-[380px] flex flex-col items-center justify-center gap-2 text-gray-400 text-xs">
                      <Loader2 size={24} className="animate-spin text-primary" />
                      Loading invoice preview...
                    </div>
                  ) : approvalPdfUrl ? (
                    <iframe
                      src={approvalPdfUrl}
                      title={`Invoice Preview ${selectedApprovalInvoice.invoiceNo}`}
                      className="w-full h-[420px] border-0 bg-neutral-900"
                    />
                  ) : (
                    <div className="p-6 space-y-3 text-xs text-gray-300 min-h-[260px]">
                      <div className="flex justify-between">
                        <span>Invoice No: <strong className="text-white">{selectedApprovalInvoice.invoiceNo}</strong></span>
                        <span>Date: <strong className="text-white">{selectedApprovalInvoice.date}</strong></span>
                      </div>
                      <p>Billed To: <strong className="text-white">{selectedApprovalInvoice.clientId?.companyName || selectedApprovalInvoice.clientName}</strong></p>
                      <p>Taxable: ₹{Number(selectedApprovalInvoice.taxableValue || 0).toLocaleString('en-IN')} | CGST: ₹{Math.round(selectedApprovalInvoice.cgst || 0).toLocaleString('en-IN')} | SGST: ₹{Math.round(selectedApprovalInvoice.sgst || 0).toLocaleString('en-IN')}</p>
                      <p className="text-base font-bold text-primary">Total: ₹{Number(selectedApprovalInvoice.totalAmount || 0).toLocaleString('en-IN')}</p>
                    </div>
                  )}

                  {/* Highlighted Dashed Box at Bottom Right */}
                  <div className="sm:absolute sm:bottom-4 sm:right-4 m-3 sm:m-0 px-4 py-3 rounded-xl border-2 border-dashed border-primary bg-surface/95 backdrop-blur-md shadow-xl text-center max-w-[245px]">
                    <PenTool size={16} className="mx-auto text-primary mb-1" />
                    <p className="text-xs font-bold text-white">Signature &amp; Seal will be placed here</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      Director Signature (left) &amp; Seal (bottom-right) on Jina Tax/Proforma
                    </p>
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 z-20 px-4 sm:px-6 py-3.5 pb-safe border-t border-border bg-surface/95 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 shrink-0">
                <span className="hidden sm:inline text-xs text-gray-400">
                  Approving stamps the official seal &amp; signature into the PDF and notifies the Accountant.
                </span>
                <div className="flex items-center gap-2.5 w-full sm:w-auto sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTargetInvoice(selectedApprovalInvoice);
                      setRejectReasonText('');
                      setRejectErrorMsg('');
                    }}
                    disabled={Boolean(approvingInvoiceId)}
                    className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle size={15} /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveInvoice(selectedApprovalInvoice)}
                    disabled={approvingInvoiceId === selectedApprovalInvoice._id}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {approvingInvoiceId === selectedApprovalInvoice._id ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Stamping...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={15} />
                        Approve &amp; Stamp
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 5: REJECT INVOICE REASON MODAL */}
      <AnimatePresence>
        {rejectTargetInvoice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !rejectingInvoice && setRejectTargetInvoice(null)}
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
            >
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Reject Invoice {rejectTargetInvoice.invoiceNo}
                  </h3>
                  <p className="text-xs text-gray-400">
                    The Accountant will be notified to edit and resubmit.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectTargetInvoice(null)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleConfirmRejectInvoice} className="p-6 space-y-4">
                {rejectErrorMsg && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    {rejectErrorMsg}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Rejection Reason <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={rejectReasonText}
                    onChange={(e) => setRejectReasonText(e.target.value)}
                    placeholder="Enter why this invoice needs revision..."
                    className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white resize-none focus:border-primary"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setRejectTargetInvoice(null)}
                    className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={rejectingInvoice}
                    className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {rejectingInvoice && <Loader2 size={14} className="animate-spin" />}
                    Confirm Rejection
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

export default Contracts;
