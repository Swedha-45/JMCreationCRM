import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import { BookOpen, RefreshCw, Loader2, AlertCircle, Building2 } from 'lucide-react';

const parseSortableDate = (dateStr, fallbackIso) => {
  if (dateStr && /^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
    const [dd, mm, yyyy] = dateStr.split('/').map(Number);
    return new Date(yyyy, mm - 1, dd).getTime();
  }
  const parsed = Date.parse(dateStr || fallbackIso || '');
  return Number.isNaN(parsed) ? new Date(fallbackIso || 0).getTime() : parsed;
};

const ClientLedgers = () => {
  const shouldReduceMotion = useReducedMotion();
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingLedger, setLoadingLedger] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadClients = async () => {
      setLoadingClients(true);
      try {
        const res = await api.get('/accounts/clients?includeFrozen=true');
        const list = res.data?.data || [];
        setClients(list);
        if (list.length > 0) setSelectedClientId(list[0]._id);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load client accounts.');
      } finally {
        setLoadingClients(false);
      }
    };
    loadClients();
  }, []);

  const fetchClientStatement = useCallback(async (clientId) => {
    if (!clientId) return;
    setLoadingLedger(true);
    setError('');
    try {
      const [invRes, payRes] = await Promise.all([
        api.get(`/accounts/invoices?clientId=${clientId}`),
        api.get(`/accounts/payments?clientId=${clientId}`),
      ]);
      setInvoices(invRes.data?.data || []);
      setPayments(payRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load client ledger statement.');
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClientId) {
      fetchClientStatement(selectedClientId);
    }
  }, [selectedClientId, fetchClientStatement]);

  const selectedClient = useMemo(
    () => clients.find((c) => c._id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  // Tally-style chronological running balance statement
  const { entries, totalDebit, totalCredit, closingBalance } = useMemo(() => {
    const raw = [];

    invoices.forEach((inv) => {
      if (inv.status === 'Cancelled') return;
      raw.push({
        id: `inv-${inv._id}`,
        sortTime: parseSortableDate(inv.date, inv.createdAt),
        date: inv.date,
        voucherNo: inv.invoiceNo,
        voucherType: 'Sales / Invoice',
        particulars: `${inv.templateType?.replace(/_/g, ' ') || 'Invoice'} (${inv.division})`,
        debit: Number(inv.totalAmount) || 0,
        credit: 0,
      });

      // Fallback if invoice had pre-existing paidAmount without Payment docs linked to it
      const hasLinkedPayments = payments.some(
        (p) => String(p.invoiceId?._id || p.invoiceId) === String(inv._id)
      );
      if (!hasLinkedPayments && Number(inv.paidAmount) > 0) {
        raw.push({
          id: `inv-paid-${inv._id}`,
          sortTime: parseSortableDate(inv.date, inv.createdAt) + 1,
          date: inv.date,
          voucherNo: `REC-${inv.invoiceNo}`,
          voucherType: 'Receipt (Opening)',
          particulars: `Paid on invoice ${inv.invoiceNo}`,
          debit: 0,
          credit: Number(inv.paidAmount) || 0,
        });
      }
    });

    payments.forEach((pay) => {
      raw.push({
        id: `pay-${pay._id}`,
        sortTime: parseSortableDate(pay.date, pay.createdAt),
        date: pay.date,
        voucherNo: pay.referenceNo || pay.invoiceId?.invoiceNo || 'Receipt',
        voucherType: `Receipt (${pay.method})`,
        particulars: `Against ${pay.invoiceId?.invoiceNo || 'Invoice'}${pay.notes ? ` — ${pay.notes}` : ''}`,
        debit: 0,
        credit: Number(pay.amount) || 0,
      });
    });

    raw.sort((a, b) => a.sortTime - b.sortTime);

    let running = 0;
    let debitSum = 0;
    let creditSum = 0;
    const withBalance = raw.map((row) => {
      debitSum += row.debit;
      creditSum += row.credit;
      running += row.debit - row.credit;
      return {
        ...row,
        balance: running,
      };
    });

    return {
      entries: withBalance,
      totalDebit: debitSum,
      totalCredit: creditSum,
      closingBalance: running,
    };
  }, [invoices, payments]);

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: LIQUID_EASE }}
      className="max-w-7xl mx-auto space-y-6 pb-12"
    >
      {/* Header & Client Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <BookOpen className="text-primary shrink-0" size={28} /> Client Financial Ledgers
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Tally-style chronological account statement showing invoices (Debit), receipts (Credit), and running balance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-surface border border-border rounded-xl px-3.5 py-2">
            <Building2 size={16} className="text-primary shrink-0" />
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              disabled={loadingClients}
              className="bg-transparent text-sm text-white font-medium focus:outline-none max-w-[240px]"
            >
              {clients.length === 0 ? (
                <option value="" className="bg-surface">
                  No clients available
                </option>
              ) : (
                clients.map((c) => (
                  <option key={c._id} value={c._id} className="bg-surface text-white">
                    {c.companyName} ({c.division || 'JM Creations'})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={() => selectedClientId && fetchClientStatement(selectedClientId)}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white cursor-pointer"
          >
            <RefreshCw size={18} className={loadingLedger ? 'animate-spin text-primary' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Selected Client Billing Summary */}
      {selectedClient && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface border border-border rounded-2xl p-4">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Account Party
            </span>
            <p className="text-base font-bold text-white truncate mt-1">
              {selectedClient.companyName}
            </p>
            <p className="text-xs text-gray-400 font-mono mt-0.5">
              GSTIN: {selectedClient.gstId || 'N/A'}
            </p>
          </div>

          <div className="bg-surface border border-border rounded-2xl p-4">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Total Billed (Debit)
            </span>
            <p className="text-xl font-extrabold text-white mt-1">
              ₹{totalDebit.toLocaleString('en-IN')}
            </p>
          </div>

          <div className="bg-surface border border-border rounded-2xl p-4">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Total Collected (Credit)
            </span>
            <p className="text-xl font-extrabold text-emerald-400 mt-1">
              ₹{totalCredit.toLocaleString('en-IN')}
            </p>
          </div>

          <div className="bg-surface border border-border rounded-2xl p-4">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Closing Balance
            </span>
            <p
              className={`text-xl font-extrabold mt-1 ${
                closingBalance > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              ₹{closingBalance.toLocaleString('en-IN')}{' '}
              <span className="text-xs font-normal text-gray-400">
                {closingBalance > 0 ? 'Dr' : 'Settled'}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Statement Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
        <table className="w-full text-left text-xs min-w-[820px]">
          <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="py-3.5 px-4">Date</th>
              <th className="py-3.5 px-4">Voucher Type</th>
              <th className="py-3.5 px-4">Ref / Invoice No</th>
              <th className="py-3.5 px-4">Particulars</th>
              <th className="py-3.5 px-4 text-right">Debit (₹)</th>
              <th className="py-3.5 px-4 text-right">Credit (₹)</th>
              <th className="py-3.5 px-4 text-right">Running Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loadingLedger ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-gray-400">
                  <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
                  Building chronological ledger...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-gray-500">
                  No ledger entries recorded for this client yet.
                </td>
              </tr>
            ) : (
              entries.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-4 text-gray-300 whitespace-nowrap">{row.date}</td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                        row.debit > 0
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      }`}
                    >
                      {row.voucherType}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-white whitespace-nowrap">
                    {row.voucherNo}
                  </td>
                  <td className="py-3.5 px-4 text-gray-300 capitalize">{row.particulars}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-white whitespace-nowrap">
                    {row.debit > 0 ? `₹${row.debit.toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-emerald-400 whitespace-nowrap">
                    {row.credit > 0 ? `₹${row.credit.toLocaleString('en-IN')}` : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-300 whitespace-nowrap">
                    ₹{row.balance.toLocaleString('en-IN')}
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

export default ClientLedgers;
