import { useState, useEffect, useCallback } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  RefreshCw,
  Download,
  Building2,
  Clock,
  PenTool,
  X,
} from 'lucide-react';

const InvoiceApproval = () => {
  const shouldReduceMotion = useReducedMotion();
  const [approvals, setApprovals] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Live PDF preview blob URL for selected invoice
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Action states
  const [approvingId, setApprovingId] = useState(null);
  const [approvedDoc, setApprovedDoc] = useState(null);
  const [downloadingSigned, setDownloadingSigned] = useState(false);

  // Reject modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const fetchApprovals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/accounts/approvals');
      const list = res.data?.data || [];
      setApprovals(list);
      setSelectedId((prev) => {
        if (prev && list.some((item) => item._id === prev)) return prev;
        return list[0]?._id || null;
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pending approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApprovals();
  }, [fetchApprovals]);

  const selectedInvoice = approvals.find((inv) => inv._id === selectedId) || null;

  // Fetch PDF blob for preview whenever selectedInvoice changes
  useEffect(() => {
    let activeUrl = '';
    const loadPdfBlob = async () => {
      if (!selectedId) {
        setPdfPreviewUrl('');
        return;
      }
      setLoadingPreview(true);
      try {
        const res = await api.get(`/documents/${selectedId}/pdf`, { responseType: 'blob' });
        const blob = new Blob([res.data], { type: 'application/pdf' });
        activeUrl = URL.createObjectURL(blob);
        setPdfPreviewUrl(activeUrl);
      } catch {
        setPdfPreviewUrl('');
      } finally {
        setLoadingPreview(false);
      }
    };
    loadPdfBlob();
    return () => {
      if (activeUrl) window.URL.revokeObjectURL(activeUrl);
    };
  }, [selectedId]);

  const handleApproveAndStamp = async () => {
    if (!selectedInvoice) return;
    setApprovingId(selectedInvoice._id);
    setError('');
    try {
      const res = await api.put(`/accounts/invoices/${selectedInvoice._id}/approve`);
      const signedInvoice = res.data?.data || selectedInvoice;
      setApprovedDoc(signedInvoice);
      setApprovals((prev) => prev.filter((item) => item._id !== selectedInvoice._id));
      const remaining = approvals.filter((item) => item._id !== selectedInvoice._id);
      setSelectedId(remaining[0]?._id || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to approve & stamp invoice.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    if (!rejectionReason.trim()) {
      setRejectError('Please provide a reason for rejecting this invoice.');
      return;
    }

    setRejecting(true);
    setRejectError('');
    try {
      await api.put(`/accounts/invoices/${selectedInvoice._id}/reject`, {
        reason: rejectionReason.trim(),
      });
      setRejectModalOpen(false);
      setRejectionReason('');
      const remaining = approvals.filter((item) => item._id !== selectedInvoice._id);
      setApprovals(remaining);
      setSelectedId(remaining[0]?._id || null);
    } catch (err) {
      setRejectError(err.response?.data?.message || 'Failed to reject invoice.');
    } finally {
      setRejecting(false);
    }
  };

  const handleDownloadSignedPdf = async (docToDownload) => {
    if (!docToDownload?._id) return;
    setDownloadingSigned(true);
    try {
      const res = await api.get(`/documents/${docToDownload._id}/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SIGNED_${docToDownload.invoiceNo || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Failed to download signed PDF.');
    } finally {
      setDownloadingSigned(false);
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
            <ShieldCheck className="text-primary shrink-0" size={28} /> E-Sign &amp; Invoice Approval Queue
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Director review console. Approve to apply your digital signature &amp; company seal or reject with remarks.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchApprovals}
          className="self-start sm:self-auto px-4 py-2.5 bg-surface border border-border rounded-xl text-xs font-semibold text-gray-300 hover:text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin text-primary' : ''} />
          Refresh Queue ({approvals.length})
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Approved Success Banner with Download Signed PDF button */}
      {approvedDoc && (
        <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="text-emerald-400 shrink-0 mt-0.5" size={22} />
            <div>
              <h3 className="text-sm font-bold text-white">
                Invoice {approvedDoc.invoiceNo} Approved &amp; Digitally Signed!
              </h3>
              <p className="text-xs text-emerald-200/80 mt-0.5">
                Director signature &amp; company seal have been embedded at the bottom-right signatory block and the Accountant has been notified.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleDownloadSignedPdf(approvedDoc)}
              disabled={downloadingSigned}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {downloadingSigned ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              Download Signed PDF
            </button>
            <button
              type="button"
              onClick={() => setApprovedDoc(null)}
              className="p-2 text-emerald-300 hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Split View */}
      {loading && approvals.length === 0 ? (
        <div className="h-64 flex flex-col items-center justify-center gap-3 text-gray-400">
          <Loader2 size={30} className="animate-spin text-primary" />
          <p className="text-sm">Loading pending invoice approvals...</p>
        </div>
      ) : approvals.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-12 text-center space-y-2">
          <CheckCircle2 size={36} className="mx-auto text-emerald-400/80" />
          <h3 className="text-base font-bold text-white">All caught up!</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto">
            There are no invoices currently waiting for Director approval &amp; e-signature.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANE: Pending Invoices List */}
          <div className="lg:col-span-4 bg-surface border border-border rounded-2xl p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Pending Approval ({approvals.length})
              </h2>
              <Clock size={14} className="text-amber-400" />
            </div>

            <div className="space-y-2.5 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
              {approvals.map((inv) => {
                const isSelected = inv._id === selectedId;
                return (
                  <button
                    key={inv._id}
                    type="button"
                    onClick={() => setSelectedId(inv._id)}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-primary/15 border-primary shadow-md'
                        : 'bg-background border-border hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-sm truncate">
                        {inv.invoiceNo}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                        Pending Approval
                      </span>
                    </div>

                    <div className="text-xs text-gray-300 font-medium truncate flex items-center gap-1.5">
                      <Building2 size={12} className="text-primary shrink-0" />
                      <span className="truncate">
                        {inv.clientId?.companyName || inv.clientName}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-border/60">
                      <span>{inv.date}</span>
                      <strong className="text-white font-mono">
                        ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT PANE: Selected Invoice Preview & Signature Area */}
          <div className="lg:col-span-8 bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            {selectedInvoice && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText size={18} className="text-primary" />
                      <h2 className="text-lg font-bold text-white">
                        {selectedInvoice.invoiceNo}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-background border border-border text-gray-300">
                        {selectedInvoice.division}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      Client:{' '}
                      <strong className="text-gray-200">
                        {selectedInvoice.clientId?.companyName || selectedInvoice.clientName}
                      </strong>{' '}
                      • Requested by{' '}
                      <strong className="text-gray-200">
                        {selectedInvoice.approvalRequestedBy?.name ||
                          selectedInvoice.createdBy?.name ||
                          'Accountant'}
                      </strong>
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[11px] text-gray-400 uppercase block">Total Value</span>
                    <span className="text-xl font-extrabold text-primary font-mono">
                      ₹{Number(selectedInvoice.totalAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Live PDF Preview */}
                <div className="bg-background border border-border rounded-xl overflow-hidden">
                  {loadingPreview ? (
                    <div className="h-[420px] flex flex-col items-center justify-center gap-2 text-gray-400 text-xs">
                      <Loader2 size={24} className="animate-spin text-primary" />
                      Rendering invoice PDF preview...
                    </div>
                  ) : pdfPreviewUrl ? (
                    <iframe
                      src={pdfPreviewUrl}
                      title={`Invoice Preview ${selectedInvoice.invoiceNo}`}
                      className="w-full h-[340px] sm:h-[460px] border-0 bg-neutral-900"
                    />
                  ) : (
                    <div className="h-[320px] flex items-center justify-center text-xs text-gray-500">
                      PDF preview unavailable. You can still approve or reject below.
                    </div>
                  )}
                </div>

                {/* Highlighted Signature & Seal Zone + Sticky Mobile Action Bar */}
                <div className="p-4 sm:p-5 rounded-2xl border-2 border-dashed border-primary/50 bg-primary/5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                      <PenTool size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">
                        Signature &amp; Seal will be applied here
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Clicking <strong>Approve &amp; Stamp</strong> applies the Director signature (left) and circular company seal (bottom-right) onto Jina Tax &amp; Proforma Invoices, with approval timestamp.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="sticky bottom-0 z-20 -mx-5 sm:mx-0 px-4 py-3 pb-safe bg-[#0A1C3D]/95 backdrop-blur-xl border-t border-primary/25 lg:static lg:bg-transparent lg:backdrop-blur-none lg:border-0 lg:p-0 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectError('');
                      setRejectionReason('');
                      setRejectModalOpen(true);
                    }}
                    disabled={Boolean(approvingId)}
                    className="flex-1 lg:flex-initial px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle size={16} /> Reject
                  </button>

                  <button
                    type="button"
                    onClick={handleApproveAndStamp}
                    disabled={approvingId === selectedInvoice._id}
                    className="flex-1 lg:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {approvingId === selectedInvoice._id ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Stamping PDF...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        Approve &amp; Stamp
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalOpen && selectedInvoice && (
        <div
          onClick={() => !rejecting && setRejectModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl pb-safe"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Reject Invoice {selectedInvoice.invoiceNo}</h3>
                <p className="text-xs text-gray-400">
                  The Accountant will be notified with your reason to edit and resubmit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-6 space-y-4">
              {rejectError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {rejectError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5">
                  Rejection Reason <span className="text-red-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Specify what needs correction (GST rate, client address, line-item rate, etc.)..."
                  className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white resize-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejecting}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {rejecting && <Loader2 size={14} className="animate-spin" />}
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default InvoiceApproval;
