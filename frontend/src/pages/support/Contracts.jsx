import { useState, useEffect, useMemo } from 'react';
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
} from 'lucide-react';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';

const DOCUMENT_TYPES = ['NDA', 'MSA', 'Handover'];

const INITIAL_CONTRACTS = [
  {
    id: 'CTR-001',
    client: 'Waymax Global',
    documentType: 'MSA',
    status: 'Signed',
    createdDate: 'Oct 12, 2026',
    expiringSoon: false,
    fileName: 'Waymax_Global_MSA_Signed.pdf',
    lockedInVault: true,
    signedAt: 'Oct 14, 2026',
    projectMovedToActive: true,
  },
  {
    id: 'CTR-002',
    client: 'A M Jain College',
    documentType: 'NDA',
    status: 'Pending Sign',
    createdDate: 'Nov 01, 2026',
    expiringSoon: true,
    fileName: 'AM_Jain_College_NDA_v2.pdf',
    lockedInVault: false,
  },
  {
    id: 'CTR-003',
    client: 'The Vibetides',
    documentType: 'Handover',
    status: 'Signed',
    createdDate: 'Sep 15, 2026',
    expiringSoon: true,
    fileName: 'Vibetides_Handover_Protocol.pdf',
    lockedInVault: true,
    signedAt: 'Sep 17, 2026',
    projectMovedToActive: true,
  },
  {
    id: 'CTR-004',
    client: 'Apex Healthcare',
    documentType: 'NDA',
    status: 'Draft',
    createdDate: 'Dec 02, 2026',
    expiringSoon: false,
    fileName: 'Apex_Healthcare_NDA_Draft.pdf',
    lockedInVault: false,
  },
];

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

const Contracts = () => {
  const shouldReduceMotion = useReducedMotion();

  const [contracts, setContracts] = useState(INITIAL_CONTRACTS);
  const [clients, setClients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Upload New Contract Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    clientName: '',
    documentType: 'NDA',
    file: null,
    fileName: '',
    requiresESignature: true,
  });

  // View/Download Modal State
  const [viewContract, setViewContract] = useState(null);

  // E-Sign Mock Modal State
  const [signContract, setSignContract] = useState(null);
  const [signatureTyped, setSignatureTyped] = useState('');
  const [copiedLinkId, setCopiedLinkId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Fetch real clients for dropdown
  useEffect(() => {
    const fetchClients = async () => {
      try {
        const res = await api.get('/clients');
        const list = res.data?.data || [];
        setClients(list);
      } catch (err) {
        console.error('Failed to load clients for contract dropdown:', err);
      }
    };
    fetchClients();
  }, []);

  // Derived Top Metrics
  const metrics = useMemo(() => {
    const totalActive = contracts.filter((c) => c.status === 'Signed').length;
    const pendingSignatures = contracts.filter((c) => c.status === 'Pending Sign').length;
    const expiringSoon = contracts.filter((c) => c.expiringSoon).length;
    return { totalActive, pendingSignatures, expiringSoon };
  }, [contracts]);

  // Filtered Contracts
  const filteredContracts = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return contracts.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.client.toLowerCase().includes(q) ||
        c.documentType.toLowerCase().includes(q)
      );
    });
  }, [contracts, searchTerm, statusFilter]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Handle Upload New Contract Submit
  const handleUploadSubmit = (e) => {
    e.preventDefault();
    const chosenClient = uploadForm.clientName.trim();
    if (!chosenClient) return;

    const nextIndex = contracts.length + 1;
    const nextId = `CTR-${String(nextIndex).padStart(3, '0')}`;
    const todayFormatted = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    const fileUrl = uploadForm.file ? URL.createObjectURL(uploadForm.file) : null;

    const newContract = {
      id: nextId,
      client: chosenClient,
      documentType: uploadForm.documentType,
      status: uploadForm.requiresESignature ? 'Pending Sign' : 'Draft',
      createdDate: todayFormatted,
      expiringSoon: false,
      fileName:
        uploadForm.fileName ||
        `${chosenClient.replace(/\s+/g, '_')}_${uploadForm.documentType}.pdf`,
      fileUrl,
      lockedInVault: false,
    };

    setContracts((prev) => [newContract, ...prev]);
    setUploadForm({
      clientName: '',
      documentType: 'NDA',
      file: null,
      fileName: '',
      requiresESignature: true,
    });
    setIsUploadOpen(false);
    showToast(
      newContract.status === 'Pending Sign'
        ? `${newContract.id} uploaded and ready for client E-Signature.`
        : `${newContract.id} saved as Draft.`
    );
  };

  // Handle Mark as Signed (E-Sign Mock)
  const handleMarkAsSigned = () => {
    if (!signContract) return;
    const signedDate = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    setContracts((prev) =>
      prev.map((c) =>
        c.id === signContract.id
          ? {
              ...c,
              status: 'Signed',
              lockedInVault: true,
              signedAt: signedDate,
              signedBy: signatureTyped.trim() || signContract.client,
              projectMovedToActive: true,
            }
          : c
      )
    );

    const signedId = signContract.id;
    setSignContract(null);
    setSignatureTyped('');
    showToast(
      `${signedId} marked as Signed! Document locked in vault and project moved to Active.`
    );
  };

  // Copy secure E-Sign link
  const handleCopySecureLink = (contract, e) => {
    if (e) e.stopPropagation();
    const url = `${window.location.origin}/contracts?sign=${contract.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url);
    }
    setCopiedLinkId(contract.id);
    setTimeout(() => setCopiedLinkId(null), 2000);
    showToast(`Secure E-Sign link copied for ${contract.client} (${contract.id}).`);
  };

  // Trigger Download of contract document
  const handleDownloadContract = (contract) => {
    if (contract.fileUrl) {
      const a = document.createElement('a');
      a.href = contract.fileUrl;
      a.download = contract.fileName || `${contract.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const content = [
      `JM CREATIONS CRM - CONTRACT VAULT RECORD`,
      `=======================================`,
      `Contract ID:   ${contract.id}`,
      `Client Name:   ${contract.client}`,
      `Document Type: ${contract.documentType}`,
      `Status:        ${contract.status}`,
      `Created Date:  ${contract.createdDate}`,
      contract.signedAt ? `Signed Date:   ${contract.signedAt}` : '',
      `Vault Locked:  ${contract.lockedInVault ? 'Yes (Encrypted Vault)' : 'No'}`,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${contract.id}_${contract.documentType}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Unique client names for dropdown (API clients + fallback from existing contracts)
  const clientDropdownOptions = useMemo(() => {
    const names = new Set();
    clients.forEach((c) => c.companyName && names.add(c.companyName));
    contracts.forEach((c) => c.client && names.add(c.client));
    return Array.from(names);
  }, [clients, contracts]);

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
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <ShieldCheck className="text-primary" size={28} />
            Contracts &amp; E-Sign Vault
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Instead of chasing clients over email for signatures, send them a secure link from this CRM. Once signed, documents lock in the vault and projects move to Active.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsUploadOpen(true)}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold text-sm rounded-xl flex items-center gap-2 shrink-0 shadow-lg shadow-primary/20 transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus size={18} />
          Upload New Contract
        </button>
      </div>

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
          <p className="text-xs text-gray-500 mt-1.5">Agreements due for renewal check</p>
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

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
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
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-gray-400">
                    No contracts match your search or status filter.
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
                      key={contract.id}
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
                          <span>{contract.id}</span>
                        </div>
                      </td>

                      <td className="p-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span>{contract.client}</span>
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
                        {contract.createdDate}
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
                                {copiedLinkId === contract.id ? (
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

      {/* ======================================================== */}
      {/* MODAL 1: UPLOAD NEW CONTRACT                             */}
      {/* ======================================================== */}
      <AnimatePresence>
        {isUploadOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsUploadOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <Upload size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Upload New Contract</h2>
                    <p className="text-xs text-gray-400">
                      Attach agreement and optionally trigger E-Signature workflow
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
                {/* Client Dropdown */}
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Client <span className="text-red-400">*</span>
                  </label>
                  <select
                    required
                    value={uploadForm.clientName}
                    onChange={(e) =>
                      setUploadForm((prev) => ({ ...prev, clientName: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  >
                    <option value="">-- Select Client --</option>
                    {clientDropdownOptions.map((clientName) => (
                      <option key={clientName} value={clientName}>
                        {clientName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Document Type Dropdown */}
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

                {/* File Upload Input */}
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

                {/* Requires E-Signature Toggle */}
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
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <Send size={15} />
                    Save Contract
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================== */}
      {/* MODAL 2: VIEW / DOWNLOAD CONTRACT                        */}
      {/* ======================================================== */}
      <AnimatePresence>
        {viewContract && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setViewContract(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <FileText size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {viewContract.id} &bull; {viewContract.documentType}
                    </h2>
                    <p className="text-xs text-gray-400">{viewContract.client}</p>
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
                  <div className="flex justify-between">
                    <span className="text-gray-400">File Name</span>
                    <span className="text-white font-mono text-xs">{viewContract.fileName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Status</span>
                    <span className="text-white font-semibold">{viewContract.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Created Date</span>
                    <span className="text-gray-200">{viewContract.createdDate}</span>
                  </div>
                  {viewContract.signedAt && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Signed Date</span>
                      <span className="text-emerald-400 font-medium">{viewContract.signedAt}</span>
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

      {/* ======================================================== */}
      {/* MODAL 3: E-SIGN MOCK SIGNATURE PAD                       */}
      {/* ======================================================== */}
      <AnimatePresence>
        {signContract && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSignContract(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25, ease: LIQUID_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <PenTool size={19} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      E-Signature Portal &bull; {signContract.id}
                    </h2>
                    <p className="text-xs text-gray-400">
                      {signContract.client} &mdash; {signContract.documentType}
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
                    Send this secure link to <strong className="text-white">{signContract.client}</strong> or complete the signature below to lock in the vault.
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

                {/* Placeholder Signature Pad (Gray box with dashed border) */}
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
                    onClick={handleMarkAsSigned}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
                  >
                    <CheckCircle2 size={16} />
                    Mark as Signed
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default Contracts;
