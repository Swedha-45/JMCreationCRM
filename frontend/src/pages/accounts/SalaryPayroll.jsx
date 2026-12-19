import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import {
  Wallet,
  Plus,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Users,
  Search,
  Upload,
  Eye,
  X,
  IndianRupee,
  Image as ImageIcon,
  Check,
} from 'lucide-react';

const PAYMENT_METHODS = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Other'];

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const getTodayDateInput = () => {
  const now = new Date();
  return now.toISOString().split('T')[0];
};

const formatMonthLabel = (monthStr) => {
  if (!monthStr) return '—';
  const match = String(monthStr).match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthStr;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

const formatDate = (d) => {
  if (!d) return '—';
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const SalaryPayroll = () => {
  const shouldReduceMotion = useReducedMotion();

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    totalPaidThisMonth: 0,
    totalPaidAllTime: 0,
    pendingCount: 0,
    pendingAmount: 0,
    activeEmployeesCount: 0,
  });
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');

  // Add / Mark Paid Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Form fields
  const [employeeId, setEmployeeId] = useState('');
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [baseSalary, setBaseSalary] = useState('');
  const [bonus, setBonus] = useState('0');
  const [deductions, setDeductions] = useState('0');
  const [status, setStatus] = useState('Paid');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [referenceNo, setReferenceNo] = useState('');
  const [paidDate, setPaidDate] = useState(getTodayDateInput());
  const [proofUrl, setProofUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Proof Image Lightbox
  const [previewProof, setPreviewProof] = useState(null);

  const fetchPayrollData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.append('status', statusFilter);
      if (monthFilter !== 'All' && monthFilter.trim()) params.append('month', monthFilter.trim());
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      const qs = params.toString();

      const [salaryRes, summaryRes, usersRes] = await Promise.all([
        api.get(`/accounts/salary${qs ? `?${qs}` : ''}`),
        api.get('/accounts/salary/summary'),
        api.get('/users'),
      ]);

      setRecords(salaryRes.data?.data || []);
      if (summaryRes.data?.data) {
        setSummary(summaryRes.data.data);
      }

      const rawUsers = usersRes.data?.data || (Array.isArray(usersRes.data) ? usersRes.data : []);
      const staffUsers = rawUsers.filter((u) => u.role && u.role !== 'client');
      setEmployees(staffUsers);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load salary payroll records.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, monthFilter, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => fetchPayrollData(), 160);
    return () => clearTimeout(t);
  }, [fetchPayrollData]);

  const computedNet = useMemo(() => {
    const base = Math.max(0, Number(baseSalary) || 0);
    const b = Math.max(0, Number(bonus) || 0);
    const d = Math.max(0, Number(deductions) || 0);
    return Math.max(0, base + b - d);
  }, [baseSalary, bonus, deductions]);

  const availableMonths = useMemo(() => {
    const set = new Set([getCurrentMonthKey()]);
    records.forEach((r) => {
      if (r.month) set.add(r.month);
    });
    return Array.from(set).sort().reverse();
  }, [records]);

  const openAddModal = () => {
    setEditingRecord(null);
    setEmployeeId(employees[0]?._id || '');
    setMonth(getCurrentMonthKey());
    setBaseSalary('');
    setBonus('0');
    setDeductions('0');
    setStatus('Paid');
    setPaymentMethod('Bank Transfer');
    setReferenceNo('');
    setPaidDate(getTodayDateInput());
    setProofUrl('');
    setNotes('');
    setModalError('');
    setIsModalOpen(true);
  };

  const openPayOrEditModal = (rec) => {
    setEditingRecord(rec);
    setEmployeeId(rec.employee?._id || rec.employee || '');
    setMonth(rec.month || getCurrentMonthKey());
    setBaseSalary(String(rec.baseSalary ?? ''));
    setBonus(String(rec.bonus ?? 0));
    setDeductions(String(rec.deductions ?? 0));
    setStatus('Paid');
    setPaymentMethod(rec.paymentMethod || 'Bank Transfer');
    setReferenceNo(rec.referenceNo || '');
    setPaidDate(
      rec.paidDate ? new Date(rec.paidDate).toISOString().split('T')[0] : getTodayDateInput()
    );
    setProofUrl(rec.proofUrl || '');
    setNotes(rec.notes || '');
    setModalError('');
    setIsModalOpen(true);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Proof image must be smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setProofUrl(reader.result);
        setModalError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!editingRecord && !employeeId) {
      setModalError('Please select an employee.');
      return;
    }
    if (!month.trim()) {
      setModalError('Please specify a payroll month.');
      return;
    }
    if (baseSalary === '' || Number(baseSalary) < 0) {
      setModalError('Please enter a valid base salary.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        employee: employeeId,
        month: month.trim(),
        baseSalary: Number(baseSalary) || 0,
        bonus: Number(bonus) || 0,
        deductions: Number(deductions) || 0,
        status,
        paymentMethod,
        referenceNo: referenceNo.trim(),
        paidDate: status === 'Paid' ? paidDate : null,
        proofUrl: proofUrl.trim(),
        notes: notes.trim(),
      };

      let savedRecord;
      if (editingRecord) {
        const res = await api.put(`/accounts/salary/${editingRecord._id}`, payload);
        savedRecord = res.data?.data;
      } else {
        const res = await api.post('/accounts/salary', payload);
        savedRecord = res.data?.data;
      }

      setIsModalOpen(false);
      setSuccessBanner({
        employeeName: savedRecord?.employee?.name || 'Employee',
        month: savedRecord?.month || month,
        netPaid: savedRecord?.netPaid ?? computedNet,
        status: savedRecord?.status || status,
        proofUrl: savedRecord?.proofUrl || proofUrl,
      });
      await fetchPayrollData();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to save salary record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickMarkPaid = async (rec) => {
    try {
      const res = await api.put(`/accounts/salary/${rec._id}`, {
        status: 'Paid',
        paidDate: new Date().toISOString(),
      });
      const updated = res.data?.data;
      setSuccessBanner({
        employeeName: updated?.employee?.name || rec.employee?.name || 'Employee',
        month: updated?.month || rec.month,
        netPaid: updated?.netPaid ?? rec.netPaid,
        status: 'Paid',
        proofUrl: updated?.proofUrl || rec.proofUrl || '',
      });
      await fetchPayrollData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark salary as paid.');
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
            <Wallet className="text-primary shrink-0" size={28} /> Salary Payroll
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Manage employee payouts, bonuses, deductions, and verified payment proofs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchPayrollData}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh Payroll"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-lg shadow-primary/20 transition-colors cursor-pointer"
          >
            <Plus size={16} /> Add Salary Payment
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Total Payroll Paid
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <IndianRupee size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-emerald-400">
            ₹{(summary.totalPaidThisMonth || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            This month ({formatMonthLabel(summary.currentMonthKey)}) · All-time: ₹
            {(summary.totalPaidAllTime || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Pending Salaries
            </span>
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400">
              <Clock size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-amber-400">{summary.pendingCount || 0}</p>
          <p className="text-xs text-gray-500 mt-1">
            Pending payout: ₹{(summary.pendingAmount || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Active Employees
            </span>
            <div className="p-2 rounded-xl bg-primary/15 text-primary">
              <Users size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white">
            {summary.activeEmployeesCount || employees.length}
          </p>
          <p className="text-xs text-gray-500 mt-1">Directors, Employees, Interns &amp; Accounts</p>
        </div>
      </div>

      {/* Confirmation Banner with Proof Thumbnail */}
      {successBanner && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">
                {successBanner.employeeName} — {formatMonthLabel(successBanner.month)} marked as{' '}
                <span className="text-emerald-400">{successBanner.status}</span>
              </p>
              <p className="text-xs text-gray-300">
                Net Payout: ₹{(Number(successBanner.netPaid) || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {successBanner.proofUrl && (
              <button
                type="button"
                onClick={() =>
                  setPreviewProof({
                    url: successBanner.proofUrl,
                    title: `${successBanner.employeeName} (${successBanner.month})`,
                  })
                }
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background/70 border border-emerald-500/30 hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <img
                  src={successBanner.proofUrl}
                  alt="Salary Proof"
                  className="w-8 h-8 rounded object-cover border border-border"
                />
                <span className="text-xs text-emerald-300 font-medium">View Proof</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
              aria-label="Dismiss banner"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search by employee, role, reference ID, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary"
          />
        </div>

        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:outline-none focus:border-primary"
        >
          <option value="All">All Months</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:outline-none focus:border-primary"
        >
          <option value="All">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      {/* Payroll Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
        <table className="w-full text-left text-xs min-w-[920px]">
          <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="py-3.5 px-4">Employee</th>
              <th className="py-3.5 px-4">Month</th>
              <th className="py-3.5 px-4 text-right">Base</th>
              <th className="py-3.5 px-4 text-right">Bonus</th>
              <th className="py-3.5 px-4 text-right">Deductions</th>
              <th className="py-3.5 px-4 text-right">Net Paid</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-center">Proof</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={9} className="p-10 text-center text-gray-400">
                  <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
                  Loading salary payroll...
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-10 text-center text-gray-400">
                  No salary records found. Click &ldquo;Add Salary Payment&rdquo; to create one.
                </td>
              </tr>
            ) : (
              records.map((rec) => {
                const isPaid = rec.status === 'Paid';
                return (
                  <tr key={rec._id} className="hover:bg-background/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-white">
                        {rec.employee?.name || 'Unknown Staff'}
                      </p>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-medium capitalize bg-primary/10 text-primary border border-primary/20">
                        {rec.employee?.role || 'staff'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-300 font-medium">
                      <p>{formatMonthLabel(rec.month)}</p>
                      {rec.paidDate && (
                        <p className="text-[10px] text-gray-500">Paid {formatDate(rec.paidDate)}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-gray-300">
                      ₹{(Number(rec.baseSalary) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-emerald-400">
                      +₹{(Number(rec.bonus) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-rose-400">
                      -₹{(Number(rec.deductions) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                      ₹{(Number(rec.netPaid) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          isPaid
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                        {rec.status}
                      </span>
                      {rec.paymentMethod && (
                        <p className="text-[10px] text-gray-500 mt-1">
                          {rec.paymentMethod}
                          {rec.referenceNo ? ` · ${rec.referenceNo}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {rec.proofUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              url: rec.proofUrl,
                              title: `${rec.employee?.name || 'Employee'} — ${formatMonthLabel(rec.month)}`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background border border-border hover:border-primary text-primary transition-colors cursor-pointer"
                          title="View Salary Proof"
                        >
                          <img
                            src={rec.proofUrl}
                            alt="Proof"
                            className="w-5 h-5 rounded object-cover"
                          />
                          <Eye size={13} />
                        </button>
                      ) : (
                        <span className="text-gray-600 text-[11px]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => handleQuickMarkPaid(rec)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Check size={12} /> Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPayOrEditModal(rec)}
                          className="px-2.5 py-1.5 rounded-lg bg-background hover:bg-surface border border-border text-gray-300 hover:text-white text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          {isPaid ? 'Update' : 'Pay & Proof'}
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

      {/* Add / Edit Salary Payment Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: LIQUID_EASE }}
              className="w-full max-w-2xl bg-surface border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col pb-safe"
            >
              <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-background/50">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Wallet size={20} className="text-primary" />
                  {editingRecord ? 'Update / Settle Salary Payment' : 'Add Salary Payment'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                {modalError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle size={16} />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Employee *
                    </label>
                    <select
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      disabled={Boolean(editingRecord)}
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary disabled:opacity-60"
                      required
                    >
                      <option value="">Select employee...</option>
                      {employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} ({emp.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Salary Month *
                    </label>
                    <input
                      type="month"
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Base Salary (₹) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      placeholder="25000"
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-emerald-400 mb-1.5">
                      Bonus (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={bonus}
                      onChange={(e) => setBonus(e.target.value)}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-rose-400 mb-1.5">
                      Deductions (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={deductions}
                      onChange={(e) => setDeductions(e.target.value)}
                      placeholder="0"
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Live Net Calculation Banner */}
                <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-200 uppercase tracking-wider">
                    Auto-Calculated Net Payout
                  </span>
                  <span className="text-lg font-extrabold text-primary font-mono">
                    ₹{computedNet.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    >
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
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
                      Reference No
                    </label>
                    <input
                      type="text"
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                      placeholder="UTR / TXN ID"
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Paid Date
                    </label>
                    <input
                      type="date"
                      value={paidDate}
                      onChange={(e) => setPaidDate(e.target.value)}
                      disabled={status !== 'Paid'}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Proof Upload / URL + Live Thumbnail Preview */}
                <div className="p-4 rounded-xl bg-background border border-border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-primary" /> Payment Proof Screenshot / URL
                    </label>
                    <label className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                      <Upload size={13} /> Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <input
                    type="text"
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder="Or paste receipt / screenshot URL..."
                    className="w-full px-3.5 py-2 bg-surface border border-border rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />

                  {proofUrl && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={proofUrl}
                        alt="Salary proof preview"
                        className="w-16 h-16 rounded-lg object-cover border border-border bg-black/40"
                      />
                      <div className="text-xs text-gray-400 flex-1 min-w-0">
                        <p className="text-emerald-400 font-medium">Proof ready for attachment</p>
                        <button
                          type="button"
                          onClick={() => setProofUrl('')}
                          className="text-rose-400 hover:underline mt-1 cursor-pointer"
                        >
                          Remove image
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5">Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional payroll notes..."
                    className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-y"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-border text-sm text-gray-300 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting && <Loader2 size={16} className="animate-spin" />}
                    {status === 'Paid' ? 'Save & Mark as Paid' : 'Save Pending Record'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Proof Image Lightbox */}
      <AnimatePresence>
        {previewProof && (
          <div
            onClick={() => setPreviewProof(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-2xl w-full bg-surface border border-border rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-bold text-white truncate">{previewProof.title}</h3>
                <button
                  type="button"
                  onClick={() => setPreviewProof(null)}
                  className="p-1 text-gray-400 hover:text-white rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-4 bg-black/50 flex items-center justify-center max-h-[75vh] overflow-auto">
                <img
                  src={previewProof.url}
                  alt={previewProof.title}
                  className="max-w-full max-h-[68vh] rounded-lg object-contain"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default SalaryPayroll;
