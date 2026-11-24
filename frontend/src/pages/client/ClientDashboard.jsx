import { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  Phone,
  Mail,
  Receipt,
  FileText,
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  Download,
  ExternalLink,
  X,
  Loader2,
  RefreshCw,
  Briefcase,
  IndianRupee,
  Layers,
  ShieldCheck,
  Users,
  Eye
} from 'lucide-react';

const ClientDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [viewingDocId, setViewingDocId] = useState(null);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [activePdfModal, setActivePdfModal] = useState(null);

  const fetchDashboardData = async (targetClientId = selectedClientId) => {
    setLoading(true);
    setError('');
    try {
      const url = targetClientId ? `/client-dashboard?clientId=${targetClientId}` : '/client-dashboard';
      const res = await api.get(url);
      setData(res.data);
      if (res.data?.client?._id && !selectedClientId) {
        setSelectedClientId(res.data.client._id);
      }
    } catch (err) {
      console.error('Failed to load client dashboard:', err);
      setError(err.response?.data?.message || 'Failed to load your client portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleClientChange = (newClientId) => {
    setSelectedClientId(newClientId);
    fetchDashboardData(newClientId);
  };

  // View PDF in Modal
  const handleViewPDF = async (doc) => {
    setViewingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, {
        responseType: 'blob',
      });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);
      setActivePdfModal({
        url: fileURL,
        invoiceNo: doc.invoiceNo,
        templateType: doc.templateType,
        totalAmount: doc.totalAmount,
      });
    } catch (err) {
      console.error('Failed to load PDF for preview', err);
      alert('Failed to preview invoice PDF. Please try downloading it directly.');
    } finally {
      setViewingDocId(null);
    }
  };

  // Direct Download PDF
  const handleDownloadPDF = async (doc) => {
    setDownloadingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, {
        responseType: 'blob',
      });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.invoiceNo || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download PDF', err);
      alert('Failed to download invoice PDF.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-gray-400">
        <Loader2 className="w-8 h-8 animate-spin text-primary shrink-0" />
        <p className="text-sm">Loading your client portal...</p>
      </div>
    );
  }

  const isDirector = data?.isDirector || user?.role === 'director';
  const clientsList = data?.clientsList || [];
  const client = data?.client || {};
  const services = data?.services || [];
  const financials = data?.financials || { totalAgreed: 0, totalPaid: 0, totalPending: 0, serviceCount: 0 };
  const invoices = data?.invoices || [];

  const clientDisplayName = client.contactPerson || client.companyName || user?.name || 'Valued Client';

  return (
    <div className="space-y-8 pb-16">
      {/* 1. Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-surface border border-border rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isDirector ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center gap-1">
                <Eye size={12} className="shrink-0" /> Director View • Project Tracking
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                <ShieldCheck size={12} className="shrink-0" /> Client Portal (Read Only)
              </span>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            {isDirector ? (
              <>Tracking: <span className="text-primary">{client.companyName || clientDisplayName}</span></>
            ) : (
              <>Welcome back, <span className="text-primary">{clientDisplayName}</span></>
            )}
          </h1>
          <p className="text-gray-400 text-xs md:text-sm">
            {isDirector
              ? 'Real-time overview of client contracted services, fulfillment progress, and billing records.'
              : 'Overview of your active services, deliverables, and official billing records.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Director Client Selector Dropdown */}
          {isDirector && clientsList.length > 0 && (
            <div className="flex items-center gap-2 bg-background border border-border rounded-xl px-3 py-2 shrink-0">
              <Users size={16} className="text-primary shrink-0" />
              <span className="text-xs text-gray-400 font-medium whitespace-nowrap">Client:</span>
              <select
                value={selectedClientId || client._id || ''}
                onChange={(e) => handleClientChange(e.target.value)}
                className="bg-transparent border-0 text-white text-xs font-semibold focus:outline-none cursor-pointer max-w-[180px] sm:max-w-[240px] truncate"
              >
                {clientsList.map((c) => (
                  <option key={c._id} value={c._id} className="bg-surface text-white">
                    {c.companyName} ({c.contactPerson})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => fetchDashboardData()}
            title="Refresh portal"
            className="p-2.5 bg-background hover:bg-white/5 border border-border text-gray-400 hover:text-white rounded-xl transition-colors shrink-0 flex items-center gap-2 text-xs font-medium"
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

      {/* 2. Client Profile Summary Card */}
      <div className="p-5 bg-surface/60 border border-border rounded-xl flex flex-wrap items-center justify-between gap-4 text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <Building2 size={16} className="text-primary shrink-0" />
          <span className="text-gray-300 font-medium">Company:</span>
          <span className="text-white font-semibold">{client.companyName || 'Not specified'}</span>
        </div>
        <div className="flex items-center gap-2">
          <Mail size={16} className="text-primary shrink-0" />
          <span className="text-gray-300 font-medium">Email:</span>
          <span className="text-white font-mono">{client.email || user?.email}</span>
        </div>
        <div className="flex items-center gap-2">
          <Phone size={16} className="text-primary shrink-0" />
          <span className="text-gray-300 font-medium">Phone:</span>
          <span className="text-white">{client.phone || 'N/A'}</span>
        </div>
        <div className="flex items-center gap-2">
          <Receipt size={16} className="text-primary shrink-0" />
          <span className="text-gray-300 font-medium">GSTIN:</span>
          <span className="text-white font-mono">{client.gstId || 'N/A'}</span>
        </div>
      </div>

      {/* 3. Financial Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Agreed */}
        <div className="p-5 bg-surface border border-border rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Total Contract</span>
            <div className="p-2 rounded-xl bg-accent/10 text-accent shrink-0">
              <IndianRupee size={16} className="shrink-0" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            ₹{financials.totalAgreed.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Sum of agreed prices across services</p>
        </div>

        {/* Total Paid */}
        <div className="p-5 bg-surface border border-border rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Total Paid</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 shrink-0">
              <CheckCircle2 size={16} className="shrink-0" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-400">
            ₹{financials.totalPaid.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Confirmed payments received</p>
        </div>

        {/* Total Pending */}
        <div className="p-5 bg-surface border border-border rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Total Pending</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 shrink-0">
              <AlertCircle size={16} className="shrink-0" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-400">
            ₹{financials.totalPending.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Outstanding balance remaining</p>
        </div>

        {/* Services Count */}
        <div className="p-5 bg-surface border border-border rounded-2xl shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Active Services</span>
            <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
              <Briefcase size={16} className="shrink-0" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            {financials.serviceCount}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Commissioned projects in progress</p>
        </div>
      </div>

      {/* 4. Active Services Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Briefcase size={20} className="text-primary shrink-0" /> Your Contracted Services
          </h2>
          <span className="text-xs text-gray-400">{services.length} items</span>
        </div>

        {services.length === 0 ? (
          <div className="p-8 text-center bg-surface border border-border rounded-2xl text-gray-500 text-sm italic">
            No active services currently listed under your account. Please consult your Project Director.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((service, idx) => {
              const agreed = Number(service.agreedPrice) || 0;
              const paid = Number(service.paidAmount) || 0;
              const pct = agreed > 0 ? Math.min(100, Math.round((paid / agreed) * 100)) : 0;

              return (
                <div
                  key={service._id || idx}
                  className="p-5 bg-surface border border-border rounded-2xl shadow-lg flex flex-col justify-between hover:border-primary/40 transition-all space-y-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-white text-base leading-snug">
                        {service.serviceName}
                      </h3>
                      <span
                        className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider shrink-0 ${
                          service.status === 'Completed'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : service.status === 'On Hold'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        }`}
                      >
                        {service.status || 'Active'}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-gray-400 mt-3">
                      <div className="flex items-center gap-2">
                        <User size={13} className="text-primary shrink-0" />
                        <span>Project Lead:</span>
                        <strong className="text-gray-200">
                          {service.personInCharge?.name || 'Assigned Specialist'}
                        </strong>
                      </div>

                      <div className="flex items-center gap-2">
                        <Clock size={13} className="text-primary shrink-0" />
                        <span>Target Deadline:</span>
                        <span className="text-gray-200">
                          {service.deadline
                            ? new Date(service.deadline).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Ongoing'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Progress Bar */}
                  <div className="pt-3 border-t border-border/50">
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="text-gray-400">Payment Fulfilled</span>
                      <span className="text-primary font-bold">{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-background rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-gray-400 mt-2">
                      <span>Agreed: ₹{agreed.toLocaleString('en-IN')}</span>
                      <span className="text-emerald-400 font-semibold">
                        Paid: ₹{paid.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Invoices & Documents Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText size={20} className="text-primary shrink-0" /> My Invoices & Documents
          </h2>
          <span className="text-xs text-gray-400">{invoices.length} records</span>
        </div>

        <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-xl">
          {invoices.length === 0 ? (
            <div className="p-10 text-center text-gray-500 text-sm italic">
              No invoices generated yet for your account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-6">Invoice No</th>
                    <th className="py-3.5 px-6">Date</th>
                    <th className="py-3.5 px-6">Document Type</th>
                    <th className="py-3.5 px-6">Total Amount</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invoices.map((doc) => {
                    const isFullyPaid = (doc.paidAmount || 0) >= (doc.totalAmount || 0);

                    return (
                      <tr key={doc._id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 px-6 font-semibold text-white whitespace-nowrap">
                          {doc.invoiceNo}
                        </td>
                        <td className="py-4 px-6 text-gray-400 whitespace-nowrap">
                          {doc.date}
                        </td>
                        <td className="py-4 px-6 text-gray-300 capitalize whitespace-nowrap">
                          {doc.templateType?.replace(/_/g, ' ') || 'Invoice'}
                        </td>
                        <td className="py-4 px-6 font-bold text-white whitespace-nowrap">
                          ₹{Number(doc.totalAmount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-4 px-6 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                              isFullyPaid
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}
                          >
                            {isFullyPaid ? 'Paid' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2 shrink-0">
                            {/* View PDF */}
                            <button
                              type="button"
                              onClick={() => handleViewPDF(doc)}
                              disabled={viewingDocId === doc._id}
                              className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
                            >
                              {viewingDocId === doc._id ? (
                                <Loader2 size={13} className="animate-spin shrink-0" />
                              ) : (
                                <FileText size={13} className="shrink-0" />
                              )}
                              <span>View PDF</span>
                            </button>

                            {/* Download PDF */}
                            <button
                              type="button"
                              onClick={() => handleDownloadPDF(doc)}
                              disabled={downloadingDocId === doc._id}
                              title="Download PDF"
                              className="p-1.5 rounded-lg bg-surface hover:bg-white/10 border border-border text-gray-300 hover:text-white text-xs shrink-0 transition-colors disabled:opacity-50"
                            >
                              {downloadingDocId === doc._id ? (
                                <Loader2 size={14} className="animate-spin shrink-0" />
                              ) : (
                                <Download size={14} className="shrink-0" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* 6. Embedded PDF Document Viewer Modal */}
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
            <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-background shrink-0">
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
    </div>
  );
};

export default ClientDashboard;
