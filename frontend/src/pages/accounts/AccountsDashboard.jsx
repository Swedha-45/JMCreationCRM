import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import {
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Percent,
  RefreshCw,
  Loader2,
  FileText,
  Receipt,
  BookOpen,
  ArrowRight,
  Building2,
} from 'lucide-react';

const AccountsDashboard = () => {
  const shouldReduceMotion = useReducedMotion();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/accounts/summary');
      setSummary(res.data?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load finance dashboard summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const totalInvoiced = summary?.totalInvoiced || 0;
  const totalCollected = summary?.totalCollected || 0;
  const totalOutstanding = summary?.totalOutstanding || 0;
  const totalCGST = summary?.totalCGST || 0;
  const totalSGST = summary?.totalSGST || 0;
  const totalGST = summary?.totalGST ?? totalCGST + totalSGST;

  const jinaStats = summary?.divisionSplit?.['Jina Groups'] || {
    invoiced: 0,
    collected: 0,
    outstanding: 0,
    cgst: 0,
    sgst: 0,
    count: 0,
  };
  const jmStats = summary?.divisionSplit?.['JM Creations'] || {
    invoiced: 0,
    collected: 0,
    outstanding: 0,
    cgst: 0,
    sgst: 0,
    count: 0,
  };

  const recentInvoices = summary?.recentInvoices || [];
  const recentPayments = summary?.recentPayments || [];

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: LIQUID_EASE }}
      className="max-w-7xl mx-auto space-y-8 pb-12"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <IndianRupee className="text-primary shrink-0" size={28} /> Finance &amp; Accounts Dashboard
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Master financial overview covering invoices, collections, outstanding balances, and GST liability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchSummary}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh Finance Summary"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
          </button>
          <Link
            to="/accounts/invoices"
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-lg shadow-primary/20 transition-colors"
          >
            <FileText size={16} /> Open Invoice Ledger
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading && !summary ? (
        <div className="h-64 flex flex-col items-center justify-center gap-3 text-gray-400">
          <Loader2 size={32} className="animate-spin text-primary" />
          <p className="text-sm">Loading Tally-style ledger metrics...</p>
        </div>
      ) : (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Invoiced</span>
                <div className="p-2 rounded-xl bg-primary/15 text-primary">
                  <FileText size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-white">
                ₹{totalInvoiced.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Across {summary?.invoiceCount || 0} active documents
              </p>
            </div>

            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Collected</span>
                <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-emerald-400">
                ₹{totalCollected.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {summary?.paidCount || 0} invoices settled in full
              </p>
            </div>

            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Total Outstanding</span>
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
                  <AlertCircle size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-amber-400">
                ₹{totalOutstanding.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-500 mt-1">Receivables pending collection</p>
            </div>

            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between text-gray-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Total GST</span>
                <div className="p-2 rounded-xl bg-purple-500/15 text-purple-400">
                  <Percent size={16} />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-white">
                ₹{Math.round(totalGST).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                CGST: ₹{Math.round(totalCGST).toLocaleString('en-IN')} • SGST: ₹
                {Math.round(totalSGST).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Division Split: Jina Groups vs JM Creations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                name: 'Jina Groups',
                stats: jinaStats,
                badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
              },
              {
                name: 'JM Creations',
                stats: jmStats,
                badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
              },
            ].map((div) => {
              const pct =
                div.stats.invoiced > 0
                  ? Math.min(100, Math.round((div.stats.collected / div.stats.invoiced) * 100))
                  : 0;

              return (
                <div
                  key={div.name}
                  className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Building2 size={18} className="text-primary" />
                      <h2 className="text-base font-bold text-white">{div.name}</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${div.badge}`}>
                      {div.stats.count} Invoices
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-background border border-border">
                      <span className="text-gray-400 block">Invoiced</span>
                      <strong className="text-white text-sm mt-0.5 block">
                        ₹{div.stats.invoiced.toLocaleString('en-IN')}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-background border border-border">
                      <span className="text-gray-400 block">Collected</span>
                      <strong className="text-emerald-400 text-sm mt-0.5 block">
                        ₹{div.stats.collected.toLocaleString('en-IN')}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl bg-background border border-border">
                      <span className="text-gray-400 block">Balance Due</span>
                      <strong className="text-amber-400 text-sm mt-0.5 block">
                        ₹{div.stats.outstanding.toLocaleString('en-IN')}
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Collection Ratio</span>
                      <span className="text-white font-semibold">{pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-background rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Module Links */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              to="/accounts/payments"
              className="p-4 bg-surface border border-border hover:border-primary/40 rounded-2xl flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <Receipt size={18} className="text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-white">Payments Ledger</h3>
                  <p className="text-xs text-gray-400">Track UPI, bank transfers &amp; receipts</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-400" />
            </Link>

            <Link
              to="/accounts/ledgers"
              className="p-4 bg-surface border border-border hover:border-primary/40 rounded-2xl flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <BookOpen size={18} className="text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-white">Client Ledgers</h3>
                  <p className="text-xs text-gray-400">Debit/credit running statements</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-400" />
            </Link>

            <Link
              to="/accounts/gst"
              className="p-4 bg-surface border border-border hover:border-primary/40 rounded-2xl flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <Percent size={18} className="text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-white">GST Reports</h3>
                  <p className="text-xs text-gray-400">Monthly CGST/SGST &amp; CSV export</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-gray-400" />
            </Link>
          </div>

          {/* Recent Invoices & Recent Payments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Invoices */}
            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Recent Invoices</h2>
                <Link
                  to="/accounts/invoices"
                  className="text-xs text-primary hover:underline font-semibold"
                >
                  View All
                </Link>
              </div>

              {recentInvoices.length === 0 ? (
                <p className="text-xs text-gray-500 py-8 text-center">No invoices recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-gray-400 uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 pr-3">Invoice</th>
                        <th className="py-2.5 pr-3">Client</th>
                        <th className="py-2.5 pr-3">Total</th>
                        <th className="py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {recentInvoices.map((inv) => (
                        <tr key={inv._id}>
                          <td className="py-3 pr-3 font-semibold text-white whitespace-nowrap">
                            {inv.invoiceNo}
                          </td>
                          <td className="py-3 pr-3 text-gray-300 truncate max-w-[160px]">
                            {inv.clientId?.companyName || inv.clientName}
                          </td>
                          <td className="py-3 pr-3 font-mono text-white whitespace-nowrap">
                            ₹{Number(inv.totalAmount || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                inv.status === 'Paid'
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                  : inv.status === 'Partially Paid'
                                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Payments */}
            <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Recent Payments</h2>
                <Link
                  to="/accounts/payments"
                  className="text-xs text-primary hover:underline font-semibold"
                >
                  View All
                </Link>
              </div>

              {recentPayments.length === 0 ? (
                <p className="text-xs text-gray-500 py-8 text-center">No payments recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-gray-400 uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 pr-3">Client</th>
                        <th className="py-2.5 pr-3">Invoice</th>
                        <th className="py-2.5 pr-3">Method</th>
                        <th className="py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {recentPayments.map((pay) => (
                        <tr key={pay._id}>
                          <td className="py-3 pr-3 font-medium text-white truncate max-w-[140px]">
                            {pay.clientId?.companyName || 'Client'}
                          </td>
                          <td className="py-3 pr-3 text-gray-400 whitespace-nowrap">
                            {pay.invoiceId?.invoiceNo || '—'}
                          </td>
                          <td className="py-3 pr-3 text-gray-300 whitespace-nowrap">{pay.method}</td>
                          <td className="py-3 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                            +₹{Number(pay.amount || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
};

export default AccountsDashboard;
