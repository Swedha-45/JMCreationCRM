import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import GenerateInvoiceModal from '../../components/GenerateInvoiceModal';
import { LIQUID_EASE } from '../../utils/motion';
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  Download,
  IndianRupee,
  X,
  ExternalLink,
  CheckCircle2,
  Send,
  Pencil,
  Lock,
  Clock,
  Trash2,
} from 'lucide-react';

const STATUS_OPTIONS = [
  'All',
  'Draft',
  'Pending Approval',
  'Approved',
  'Rejected',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Cancelled',
];
const DIVISION_OPTIONS = ['All', 'Jina Groups', 'JM Creations'];
const PAYMENT_METHODS = ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];

const STATUS_BADGE = {
  Draft: 'bg-gray-500/15 text-gray-300 border-gray-500/30',
  'Pending Approval': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Approved: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  Paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Partially Paid': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Sent: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Overdue: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  Cancelled: 'bg-red-500/15 text-red-400 border-red-500/30',
};

const InvoicesLedger = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const isDirector = user?.role === 'director';

  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Create / Edit Invoice Modal
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [sendingApprovalId, setSendingApprovalId] = useState(null);

  // PDF Preview / Download state
  const [viewingDocId, setViewingDocId] = useState(null);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [deletingDocId, setDeletingDocId] = useState(null);
  const [activePdfModal, setActivePdfModal] = useState(null);

  // Record Payment Modal state
  const [paymentTarget, setPaymentTarget] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    method: 'UPI',
    referenceNo: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.append('status', statusFilter);
      if (divisionFilter !== 'All') params.append('division', divisionFilter);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());

      const qs = params.toString();
      const [invRes, clientsRes] = await Promise.all([
        api.get(`/accounts/invoices${qs ? `?${qs}` : ''}`),
        api.get('/accounts/clients'),
      ]);

      setInvoices(invRes.data?.data || []);
      setClients(clientsRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load invoice ledger.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, divisionFilter, searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInvoices();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchInvoices]);

  const handleViewPDF = async (doc) => {
    setViewingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, { responseType: 'blob' });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);
      setActivePdfModal({
        url: fileURL,
        invoiceNo: doc.invoiceNo,
        templateType: doc.templateType,
        totalAmount: doc.totalAmount,
      });
    } catch {
      alert('Failed to preview invoice PDF.');
    } finally {
      setViewingDocId(null);
    }
  };

  const handleDownloadPDF = async (doc) => {
    setDownloadingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, { responseType: 'blob' });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.invoiceNo || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to download invoice PDF.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleSendForApproval = async (inv) => {
    setSendingApprovalId(inv._id);
    setError('');
    try {
      const res = await api.put(`/accounts/invoices/${inv._id}/send-approval`);
      const updated = res.data?.data;
      if (updated) {
        setInvoices((prev) => prev.map((row) => (row._id === updated._id ? updated : row)));
      }
      if (isDirector) {
        navigate('/accounts/approvals');
      } else {
        setToastMsg(`Invoice ${inv.invoiceNo} submitted! Waiting for Director approval.`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send invoice for approval.');
    } finally {
      setSendingApprovalId(null);
    }
  };

  const handleDeleteInvoice = async (inv) => {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete invoice ${inv.invoiceNo} (${inv.clientId?.companyName || inv.clientName || 'Client'})?`
    );
    if (!confirmed) return;

    setDeletingDocId(inv._id);
    setError('');
    try {
      const res = await api.delete(`/accounts/invoices/${inv._id}`);
      setInvoices((prev) => prev.filter((row) => row._id !== inv._id));
      setToastMsg(res.data?.message || `Invoice ${inv.invoiceNo} deleted successfully.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete invoice.');
    } finally {
      setDeletingDocId(null);
    }
  };

  const openPaymentModal = (inv) => {
    setPaymentTarget(inv);
    setPaymentForm({
      amount: inv.balanceDue > 0 ? String(inv.balanceDue) : '',
      method: 'UPI',
      referenceNo: '',
      date: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setPaymentError('');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const amt = Number(paymentForm.amount);
    if (!amt || amt <= 0) {
      setPaymentError('Please enter a valid positive payment amount.');
      return;
    }

    setSavingPayment(true);
    setPaymentError('');
    try {
      const res = await api.put(`/accounts/invoices/${paymentTarget._id}/payment`, {
        amount: amt,
        method: paymentForm.method,
        referenceNo: paymentForm.referenceNo,
        date: paymentForm.date,
        notes: paymentForm.notes,
      });

      const updatedInvoice = res.data?.data?.invoice;
      if (updatedInvoice) {
        setInvoices((prev) =>
          prev.map((inv) => (inv._id === updatedInvoice._id ? updatedInvoice : inv))
        );
      } else {
        fetchInvoices();
      }
      setToastMsg(res.data?.message || 'Payment recorded successfully.');
      setPaymentTarget(null);
    } catch (err) {
      setPaymentError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: LIQUID_EASE }}
      className="max-w-7xl mx-auto space-y-6 pb-12"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <FileText className="text-primary shrink-0" size={28} /> Master Invoice Ledger
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Generate GST &amp; Proforma invoices, filter by division/status, and record client payments.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchInvoices}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white cursor-pointer"
            title="Refresh Ledger"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingInvoice(null);
              setIsInvoiceModalOpen(true);
            }}
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-lg shadow-primary/20 transition-colors cursor-pointer"
          >
            <Plus size={16} /> + New Invoice
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg('')}
            className="text-emerald-400 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Rejected Invoices Alert Banner */}
      {invoices.some((inv) => inv.status === 'Rejected') && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
          <div className="flex items-center gap-2 text-rose-300 text-sm font-bold">
            <AlertCircle size={18} className="shrink-0" />
            <span>Rejected Invoices Requiring Correction &amp; Resubmission</span>
          </div>
          <div className="space-y-2">
            {invoices
              .filter((inv) => inv.status === 'Rejected')
              .map((rej) => (
                <div
                  key={`rej-${rej._id}`}
                  className="p-3 rounded-xl bg-background/80 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-white">
                      {rej.invoiceNo} ({rej.clientId?.companyName || rej.clientName})
                    </p>
                    <p className="text-rose-200">
                      <strong className="text-rose-400">Director Remark:</strong>{' '}
                      {rej.rejectionReason || 'Please review and correct.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingInvoice(rej);
                      setIsInvoiceModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <Pencil size={12} /> Edit &amp; Resubmit
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3 shadow-lg">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search invoice no, client name, or GSTIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
          />
        </div>

        <select
          value={divisionFilter}
          onChange={(e) => setDivisionFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:border-primary"
        >
          {DIVISION_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All Divisions' : d}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:border-primary"
        >
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st === 'All' ? 'All Statuses' : st}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile Invoice Cards (< md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="bg-surface border border-border rounded-2xl p-10 text-center text-gray-400">
            <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
            Loading invoices ledger...
          </div>
        ) : invoices.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-8 text-center text-gray-500 text-sm">
            No invoices match your filters. Click &ldquo;+ New Invoice&rdquo; to generate one.
          </div>
        ) : (
          invoices.map((inv) => {
            const badgeClass = STATUS_BADGE[inv.status] || STATUS_BADGE.Sent;
            const isLocked = inv.status === 'Approved' || Boolean(inv.approvedBy) || inv.status === 'Paid';
            const canSendApproval = inv.status === 'Draft' || inv.status === 'Rejected';
            const canRecordPayment =
              !['Draft', 'Pending Approval', 'Rejected', 'Paid', 'Cancelled'].includes(inv.status);
            const canDelete = isDirector || (!isLocked && Number(inv.paidAmount || 0) === 0);

            return (
              <div
                key={inv._id}
                className="bg-surface border border-border rounded-2xl p-4 space-y-3 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-white text-sm">
                      <span className="truncate">{inv.invoiceNo}</span>
                      {isLocked && <Lock size={12} className="text-sky-400 shrink-0" />}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {inv.date} • {inv.templateType?.replace(/_/g, ' ') || 'Invoice'}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${badgeClass}`}>
                    {inv.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {inv.clientId?.companyName || inv.clientName || 'Client'}
                    </p>
                    <p className="text-[11px] text-gray-500 font-mono">
                      {inv.clientId?.gstId || inv.clientGstin || 'N/A'}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                      inv.division === 'Jina Groups'
                        ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                        : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                    }`}
                  >
                    {inv.division}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-background border border-border text-xs">
                  <div>
                    <span className="text-[10px] text-gray-500 uppercase block">Total</span>
                    <span className="font-mono font-bold text-white">
                      ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-500 uppercase block">Paid</span>
                    <span className="font-mono font-semibold text-emerald-400">
                      ₹{Number(inv.paidAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-gray-500 uppercase block">Balance</span>
                    <span className="font-mono font-semibold text-amber-400">
                      ₹{Number(inv.balanceDue || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                  {canSendApproval && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInvoice(inv);
                          setIsInvoiceModalOpen(true);
                        }}
                        className="px-3 py-2 rounded-xl bg-background border border-border text-gray-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil size={12} />
                        {inv.status === 'Rejected' ? 'Edit & Resubmit' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendForApproval(inv)}
                        disabled={sendingApprovalId === inv._id}
                        className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {sendingApprovalId === inv._id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Send size={12} />
                        )}
                        Send Approval
                      </button>
                    </>
                  )}
                  {canRecordPayment && (
                    <button
                      type="button"
                      onClick={() => openPaymentModal(inv)}
                      className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <IndianRupee size={12} /> Pay
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleViewPDF(inv)}
                    disabled={viewingDocId === inv._id}
                    className="px-3 py-2 rounded-xl bg-primary/15 text-primary border border-primary/30 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {viewingDocId === inv._id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <FileText size={12} />
                    )}
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPDF(inv)}
                    disabled={downloadingDocId === inv._id}
                    title="Download PDF"
                    className="p-2 rounded-xl bg-background border border-border text-gray-300 hover:text-white cursor-pointer disabled:opacity-50"
                  >
                    {downloadingDocId === inv._id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Download size={14} />
                    )}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteInvoice(inv)}
                      disabled={deletingDocId === inv._id}
                      title="Delete Invoice"
                      className="ml-auto p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 cursor-pointer disabled:opacity-50"
                    >
                      {deletingDocId === inv._id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Master Ledger Table (Desktop >= md) */}
      <div className="hidden md:block bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
        <table className="w-full text-left text-xs min-w-[1120px]">
          <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="py-3.5 px-4">Invoice No</th>
              <th className="py-3.5 px-3">Date</th>
              <th className="py-3.5 px-3">Client</th>
              <th className="py-3.5 px-3">Division</th>
              <th className="py-3.5 px-3">Type</th>
              <th className="py-3.5 px-3 text-right">Taxable</th>
              <th className="py-3.5 px-3 text-right">CGST</th>
              <th className="py-3.5 px-3 text-right">SGST</th>
              <th className="py-3.5 px-3 text-right">Total</th>
              <th className="py-3.5 px-3 text-right">Paid</th>
              <th className="py-3.5 px-3 text-right">Balance</th>
              <th className="py-3.5 px-3">Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={13} className="p-10 text-center text-gray-400">
                  <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
                  Loading invoices ledger...
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={13} className="p-10 text-center text-gray-500">
                  No invoices match your filters. Click "+ New Invoice" to generate one.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => {
                const badgeClass = STATUS_BADGE[inv.status] || STATUS_BADGE.Sent;
                const isLocked = inv.status === 'Approved' || Boolean(inv.approvedBy) || inv.status === 'Paid';
                const canSendApproval = inv.status === 'Draft' || inv.status === 'Rejected';
                const canRecordPayment =
                  !['Draft', 'Pending Approval', 'Rejected', 'Paid', 'Cancelled'].includes(inv.status);
                const canDelete = isDirector || (!isLocked && Number(inv.paidAmount || 0) === 0);

                return (
                  <tr key={inv._id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-white whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{inv.invoiceNo}</span>
                        {isLocked && (
                          <Lock size={11} className="text-sky-400" title="Approved & Locked" />
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-gray-400 whitespace-nowrap">{inv.date}</td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-white truncate max-w-[160px]">
                        {inv.clientId?.companyName || inv.clientName || 'Client'}
                      </div>
                      <div className="text-[10px] text-gray-500 font-mono">
                        {inv.clientId?.gstId || inv.clientGstin || 'N/A'}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          inv.division === 'Jina Groups'
                            ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                            : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        }`}
                      >
                        {inv.division}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-gray-300 capitalize whitespace-nowrap">
                      {inv.templateType?.replace(/_/g, ' ') || 'Invoice'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-gray-300 whitespace-nowrap">
                      ₹{Number(inv.taxableValue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-gray-400 whitespace-nowrap">
                      ₹{Math.round(inv.cgst || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-gray-400 whitespace-nowrap">
                      ₹{Math.round(inv.sgst || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-bold text-white whitespace-nowrap">
                      ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-emerald-400 whitespace-nowrap">
                      ₹{Number(inv.paidAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-amber-400 font-semibold whitespace-nowrap">
                      ₹{Number(inv.balanceDue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {inv.status === 'Pending Approval' ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border bg-amber-500/15 text-amber-300 border-amber-500/30 inline-flex items-center gap-1">
                          <Clock size={10} /> Waiting for Director Approval
                        </span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeClass}`}>
                          {inv.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {canSendApproval && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingInvoice(inv);
                                setIsInvoiceModalOpen(true);
                              }}
                              title={inv.status === 'Rejected' ? 'Edit & Resubmit' : 'Edit Draft'}
                              className="px-2.5 py-1 rounded-lg bg-background hover:bg-white/10 border border-border text-gray-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil size={11} />
                              {inv.status === 'Rejected' ? 'Edit & Resubmit' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSendForApproval(inv)}
                              disabled={sendingApprovalId === inv._id}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {sendingApprovalId === inv._id ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <Send size={11} />
                              )}
                              Send for Approval
                            </button>
                          </>
                        )}
                        {canRecordPayment && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(inv)}
                            title="Record Payment"
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <IndianRupee size={12} /> Pay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleViewPDF(inv)}
                          disabled={viewingDocId === inv._id}
                          title="View PDF"
                          className="px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {viewingDocId === inv._id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <FileText size={12} />
                          )}
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPDF(inv)}
                          disabled={downloadingDocId === inv._id}
                          title={isLocked ? 'Download Signed PDF' : 'Download PDF'}
                          className="p-1.5 rounded-lg bg-background hover:bg-white/10 border border-border text-gray-300 hover:text-white cursor-pointer disabled:opacity-50"
                        >
                          {downloadingDocId === inv._id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Download size={12} />
                          )}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteInvoice(inv)}
                            disabled={deletingDocId === inv._id}
                            title="Delete Invoice"
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                          >
                            {deletingDocId === inv._id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Trash2 size={12} />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Generate / Edit Invoice Modal */}
      {isInvoiceModalOpen && (
        <GenerateInvoiceModal
          isOpen={isInvoiceModalOpen}
          onClose={() => {
            setIsInvoiceModalOpen(false);
            setEditingInvoice(null);
          }}
          clients={clients}
          editingInvoice={editingInvoice}
          endpoint="/accounts/invoices"
          onInvoiceGenerated={(savedDoc, submittedStatus) => {
            if (submittedStatus === 'Pending Approval') {
              if (isDirector) {
                navigate('/accounts/approvals');
                return;
              }
              setToastMsg('Invoice submitted for Director approval!');
            } else {
              setToastMsg('Draft invoice saved to ledger! Click "Send for Approval" when ready.');
            }
            fetchInvoices();
          }}
        />
      )}

      {/* Record Payment Modal */}
      {paymentTarget && (
        <div
          onClick={() => !savingPayment && setPaymentTarget(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Record Invoice Payment</h3>
                <p className="text-xs text-gray-400">
                  {paymentTarget.invoiceNo} • Balance Due: ₹
                  {Number(paymentTarget.balanceDue || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {paymentError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {paymentError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Payment Amount (₹) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={paymentForm.amount}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Payment Method
                  </label>
                  <select
                    value={paymentForm.method}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, method: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentForm.date}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Transaction / UTR / Cheque Reference No
                </label>
                <input
                  type="text"
                  value={paymentForm.referenceNo}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, referenceNo: e.target.value }))
                  }
                  placeholder="e.g. UTR3124567890"
                  className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={paymentForm.notes}
                  onChange={(e) =>
                    setPaymentForm((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Optional receipt notes..."
                  className="w-full px-3.5 py-2 bg-background border border-border rounded-xl text-sm text-white resize-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setPaymentTarget(null)}
                  className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {savingPayment && <Loader2 size={14} className="animate-spin" />}
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Embedded PDF Modal */}
      {activePdfModal && (
        <div
          onClick={() => {
            window.URL.revokeObjectURL(activePdfModal.url);
            setActivePdfModal(null);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-black/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-5xl h-[90vh] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden pb-safe"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-background">
              <div>
                <h4 className="font-bold text-white text-sm">{activePdfModal.invoiceNo}</h4>
                <p className="text-xs text-gray-400 capitalize">
                  {activePdfModal.templateType?.replace(/_/g, ' ')} • ₹
                  {Number(activePdfModal.totalAmount || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activePdfModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-surface border border-border rounded-lg text-xs text-gray-200 inline-flex items-center gap-1"
                >
                  <ExternalLink size={13} /> Open
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.URL.revokeObjectURL(activePdfModal.url);
                    setActivePdfModal(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-neutral-900">
              <iframe src={activePdfModal.url} title="Invoice Preview" className="w-full h-full border-0" />
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default InvoicesLedger;
