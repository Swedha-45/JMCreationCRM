import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import { Receipt, Search, RefreshCw, Loader2, AlertCircle, IndianRupee } from 'lucide-react';

const METHODS = ['All', 'UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];

const Payments = () => {
  const shouldReduceMotion = useReducedMotion();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState('All');

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (methodFilter !== 'All') params.append('method', methodFilter);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      const qs = params.toString();

      const res = await api.get(`/accounts/payments${qs ? `?${qs}` : ''}`);
      setPayments(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load payment records.');
    } finally {
      setLoading(false);
    }
  }, [methodFilter, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => fetchPayments(), 180);
    return () => clearTimeout(t);
  }, [fetchPayments]);

  const totalCollected = useMemo(
    () => payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments]
  );

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: LIQUID_EASE }}
      className="max-w-7xl mx-auto space-y-6 pb-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Receipt className="text-primary shrink-0" size={28} /> Payment Receipts History
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Audit trail of all client payment receipts across invoices and divisions.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPayments}
          className="self-start sm:self-auto p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white cursor-pointer"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Filtered Receipts Total
            </span>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">
              ₹{totalCollected.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400">
            <IndianRupee size={20} />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Recorded Transactions
            </span>
            <p className="text-2xl font-extrabold text-white mt-1">{payments.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-primary/15 text-primary">
            <Receipt size={20} />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Method Filter */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search by client, invoice no, reference ID, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:border-primary"
          />
        </div>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:border-primary"
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {m === 'All' ? 'All Payment Methods' : m}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
        <table className="w-full text-left text-xs min-w-[850px]">
          <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="py-3.5 px-4">Date</th>
              <th className="py-3.5 px-4">Client</th>
              <th className="py-3.5 px-4">Invoice No</th>
              <th className="py-3.5 px-4">Method</th>
              <th className="py-3.5 px-4">Reference No</th>
              <th className="py-3.5 px-4 text-right">Amount</th>
              <th className="py-3.5 px-4">Recorded By</th>
              <th className="py-3.5 px-4">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-gray-400">
                  <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
                  Loading payment history...
                </td>
              </tr>
            ) : payments.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-gray-500">
                  No payment records found. Record a payment from the Invoice Ledger.
                </td>
              </tr>
            ) : (
              payments.map((pay) => (
                <tr key={pay._id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-4 text-gray-300 whitespace-nowrap">{pay.date}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-white">
                      {pay.clientId?.companyName || 'Client'}
                    </div>
                    <div className="text-[10px] text-gray-400">{pay.clientId?.division || ''}</div>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-primary whitespace-nowrap">
                    {pay.invoiceId?.invoiceNo || '—'}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-background border border-border text-gray-200">
                      {pay.method}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-gray-300 whitespace-nowrap">
                    {pay.referenceNo || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                    +₹{Number(pay.amount || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-gray-300 whitespace-nowrap">
                    {pay.recordedBy?.name || 'System'}
                  </td>
                  <td className="py-3.5 px-4 text-gray-400 max-w-[220px] truncate">
                    {pay.notes || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
};

export default Payments;
