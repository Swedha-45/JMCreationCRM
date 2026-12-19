import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import { Percent, Download, RefreshCw, Loader2, AlertCircle, Building2 } from 'lucide-react';

const getMonthKeyAndLabel = (dateStr, createdAt) => {
  let d = null;
  if (dateStr && /^\d{2}\/\d{2}\/\d{4}$/.test(dateStr)) {
    const [dd, mm, yyyy] = dateStr.split('/').map(Number);
    d = new Date(yyyy, mm - 1, dd);
  } else if (dateStr && !Number.isNaN(Date.parse(dateStr))) {
    d = new Date(dateStr);
  } else if (createdAt) {
    d = new Date(createdAt);
  }
  if (!d || Number.isNaN(d.getTime())) {
    return { key: 'unknown', label: 'Unspecified Month' };
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return { key: `${yyyy}-${mm}`, label };
};

const GSTReports = () => {
  const shouldReduceMotion = useReducedMotion();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/accounts/invoices');
      setInvoices(res.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load GST report data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const { monthlyRows, divisionRows, totals } = useMemo(() => {
    const active = invoices.filter((inv) => inv.status !== 'Cancelled');
    const monthMap = new Map();
    const divMap = new Map([
      ['Jina Groups', { division: 'Jina Groups', count: 0, taxable: 0, cgst: 0, sgst: 0, total: 0 }],
      ['JM Creations', { division: 'JM Creations', count: 0, taxable: 0, cgst: 0, sgst: 0, total: 0 }],
    ]);

    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let grandTotal = 0;

    active.forEach((inv) => {
      const taxable = Number(inv.taxableValue) || 0;
      const cgst = Number(inv.cgst) || 0;
      const sgst = Number(inv.sgst) || 0;
      const total = Number(inv.totalAmount) || 0;

      totalTaxable += taxable;
      totalCgst += cgst;
      totalSgst += sgst;
      grandTotal += total;

      const { key, label } = getMonthKeyAndLabel(inv.date, inv.createdAt);
      if (!monthMap.has(key)) {
        monthMap.set(key, { key, label, count: 0, taxable: 0, cgst: 0, sgst: 0, total: 0 });
      }
      const mRow = monthMap.get(key);
      mRow.count += 1;
      mRow.taxable += taxable;
      mRow.cgst += cgst;
      mRow.sgst += sgst;
      mRow.total += total;

      const divKey = inv.division === 'Jina Groups' ? 'Jina Groups' : 'JM Creations';
      const dRow = divMap.get(divKey);
      dRow.count += 1;
      dRow.taxable += taxable;
      dRow.cgst += cgst;
      dRow.sgst += sgst;
      dRow.total += total;
    });

    const monthlySorted = Array.from(monthMap.values()).sort((a, b) =>
      b.key.localeCompare(a.key)
    );

    return {
      monthlyRows: monthlySorted,
      divisionRows: Array.from(divMap.values()),
      totals: {
        taxable: totalTaxable,
        cgst: totalCgst,
        sgst: totalSgst,
        gst: totalCgst + totalSgst,
        total: grandTotal,
      },
    };
  }, [invoices]);

  const handleExportCsv = () => {
    const active = invoices.filter((inv) => inv.status !== 'Cancelled');
    const headers = [
      'Invoice No',
      'Date',
      'Client Name',
      'GSTIN',
      'Division',
      'Template Type',
      'Taxable Value',
      'CGST',
      'SGST',
      'Total GST',
      'Invoice Total',
      'Paid Amount',
      'Balance Due',
      'Status',
    ];

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = active.map((inv) => [
      inv.invoiceNo,
      inv.date,
      inv.clientId?.companyName || inv.clientName || '',
      inv.clientId?.gstId || inv.clientGstin || '',
      inv.division || '',
      inv.templateType || '',
      Number(inv.taxableValue || 0).toFixed(2),
      Number(inv.cgst || 0).toFixed(2),
      Number(inv.sgst || 0).toFixed(2),
      Number((inv.cgst || 0) + (inv.sgst || 0)).toFixed(2),
      Number(inv.totalAmount || 0).toFixed(2),
      Number(inv.paidAmount || 0).toFixed(2),
      Number(inv.balanceDue || 0).toFixed(2),
      inv.status || '',
    ]);

    const csvContent = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `JM_GST_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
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
            <Percent className="text-primary shrink-0" size={28} /> GST Compliance Reports
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Monthly CGST/SGST liability breakdown, division-wise GST split, and CSV filing export.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchData}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white cursor-pointer"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || invoices.length === 0}
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-lg shadow-primary/20 cursor-pointer disabled:opacity-50"
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5">
          <span className="text-xs uppercase font-semibold text-gray-400">Taxable Value</span>
          <p className="text-2xl font-extrabold text-white mt-1">
            ₹{Math.round(totals.taxable).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-5">
          <span className="text-xs uppercase font-semibold text-gray-400">Total CGST (9%)</span>
          <p className="text-2xl font-extrabold text-sky-400 mt-1">
            ₹{Math.round(totals.cgst).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-5">
          <span className="text-xs uppercase font-semibold text-gray-400">Total SGST (9%)</span>
          <p className="text-2xl font-extrabold text-purple-400 mt-1">
            ₹{Math.round(totals.sgst).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-5">
          <span className="text-xs uppercase font-semibold text-gray-400">Combined Tax (GST)</span>
          <p className="text-2xl font-extrabold text-emerald-400 mt-1">
            ₹{Math.round(totals.gst).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Division-Wise GST Breakdown */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Building2 size={18} className="text-primary" /> Division-Wise GST Breakdown
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[650px]">
            <thead className="border-b border-border text-gray-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Division</th>
                <th className="py-3 px-4 text-right">Invoices</th>
                <th className="py-3 px-4 text-right">Taxable Value</th>
                <th className="py-3 px-4 text-right">CGST</th>
                <th className="py-3 px-4 text-right">SGST</th>
                <th className="py-3 px-4 text-right">Total GST</th>
                <th className="py-3 px-4 text-right">Gross Billed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {divisionRows.map((row) => (
                <tr key={row.division} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4 font-bold text-white">{row.division}</td>
                  <td className="py-3.5 px-4 text-right text-gray-300">{row.count}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-gray-200">
                    ₹{Math.round(row.taxable).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-sky-400">
                    ₹{Math.round(row.cgst).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-purple-400">
                    ₹{Math.round(row.sgst).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-emerald-400 font-bold">
                    ₹{Math.round(row.cgst + row.sgst).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-white font-bold">
                    ₹{Math.round(row.total).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Summary Table */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
        <h2 className="text-base font-bold text-white">Monthly CGST / SGST Summary</h2>
        {loading ? (
          <div className="p-8 text-center text-gray-400">
            <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
            Calculating GST summary...
          </div>
        ) : monthlyRows.length === 0 ? (
          <p className="text-xs text-gray-500 py-8 text-center">No invoices available for GST reporting yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[650px]">
              <thead className="border-b border-border text-gray-400 uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4 text-right">Invoices</th>
                  <th className="py-3 px-4 text-right">Taxable Value</th>
                  <th className="py-3 px-4 text-right">CGST</th>
                  <th className="py-3 px-4 text-right">SGST</th>
                  <th className="py-3 px-4 text-right">Total GST</th>
                  <th className="py-3 px-4 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {monthlyRows.map((m) => (
                  <tr key={m.key} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-4 font-semibold text-white">{m.label}</td>
                    <td className="py-3.5 px-4 text-right text-gray-300">{m.count}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-gray-200">
                      ₹{Math.round(m.taxable).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sky-400">
                      ₹{Math.round(m.cgst).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-purple-400">
                      ₹{Math.round(m.sgst).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                      ₹{Math.round(m.cgst + m.sgst).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                      ₹{Math.round(m.total).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default GSTReports;
