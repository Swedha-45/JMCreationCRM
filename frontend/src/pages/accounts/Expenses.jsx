import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../../api/axios';
import { LIQUID_EASE } from '../../utils/motion';
import {
  CreditCard,
  Plus,
  RefreshCw,
  Loader2,
  AlertCircle,
  Search,
  Trash2,
  Upload,
  Eye,
  X,
  TrendingUp,
  TrendingDown,
  Tag,
  Image as ImageIcon,
  PieChart as PieChartIcon,
} from 'lucide-react';

const EXPENSE_CATEGORIES = [
  'Event',
  'Video Shoot',
  'Photo/Editing',
  'Software/Tools',
  'Office',
  'Travel',
  'Marketing',
  'Other',
];

const PAYMENT_METHODS = ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];

const CATEGORY_COLORS = {
  Event: '#2868C6',
  'Video Shoot': '#91D2F4',
  'Photo/Editing': '#CBA2EA',
  'Software/Tools': '#10B981',
  Office: '#F59E0B',
  Travel: '#6366F1',
  Marketing: '#F43F5E',
  Other: '#64748B',
};

const getTodayDateInput = () => new Date().toISOString().split('T')[0];

const formatDate = (d) => {
  if (!d) return '—';
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Expenses = () => {
  const shouldReduceMotion = useReducedMotion();

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({
    totalExpenses: 0,
    collectedRevenue: 0,
    netProfit: 0,
    expenseCount: 0,
    categoryBreakdown: [],
    topCategory: null,
  });
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Add Expense Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Event');
  const [clientId, setClientId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayDateInput());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Proof Image Lightbox
  const [previewProof, setPreviewProof] = useState(null);

  const fetchExpensesData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'All') params.append('category', categoryFilter);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      const qs = params.toString();

      const [expRes, summaryRes, clientsRes, projectsRes] = await Promise.all([
        api.get(`/accounts/expenses${qs ? `?${qs}` : ''}`),
        api.get('/accounts/expenses/summary'),
        api.get('/accounts/clients').catch(() => ({ data: { data: [] } })),
        api.get('/accounts/projects').catch(() => ({ data: { data: [] } })),
      ]);

      setExpenses(expRes.data?.data || []);
      if (summaryRes.data?.data) {
        setSummary(summaryRes.data.data);
      }
      setClients(clientsRes.data?.data || []);
      setProjects(projectsRes.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load company expenses.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => fetchExpensesData(), 160);
    return () => clearTimeout(t);
  }, [fetchExpensesData]);

  const filteredProjects = useMemo(() => {
    if (!clientId) return projects;
    return projects.filter((p) => String(p.client) === String(clientId));
  }, [projects, clientId]);

  const pieData = useMemo(
    () =>
      (summary.categoryBreakdown || []).map((item) => ({
        name: item.category,
        value: Number(item.amount) || 0,
        count: item.count || 0,
        color: CATEGORY_COLORS[item.category] || '#64748B',
      })),
    [summary.categoryBreakdown]
  );

  const openAddModal = () => {
    setTitle('');
    setCategory('Event');
    setClientId('');
    setProjectId('');
    setAmount('');
    setDate(getTodayDateInput());
    setPaymentMethod('UPI');
    setReferenceNo('');
    setProofUrl('');
    setNotes('');
    setModalError('');
    setIsModalOpen(true);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Receipt / proof image must be smaller than 5 MB.');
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

    if (!title.trim()) {
      setModalError('Please enter an expense title or reason.');
      return;
    }
    if (amount === '' || Number(amount) < 0) {
      setModalError('Please enter a valid expense amount.');
      return;
    }
    if (!date) {
      setModalError('Please select an expense date.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/accounts/expenses', {
        title: title.trim(),
        category,
        client: clientId || null,
        project: projectId || null,
        amount: Number(amount),
        date,
        paymentMethod,
        referenceNo: referenceNo.trim(),
        proofUrl: proofUrl.trim(),
        notes: notes.trim(),
      });

      setIsModalOpen(false);
      await fetchExpensesData();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to record expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = async (exp) => {
    const confirmed = window.confirm(
      `Delete expense "${exp.title}" (₹${(Number(exp.amount) || 0).toLocaleString('en-IN')})?`
    );
    if (!confirmed) return;

    try {
      await api.delete(`/accounts/expenses/${exp._id}`);
      await fetchExpensesData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete expense.');
    }
  };

  const netProfitPositive = (summary.netProfit || 0) >= 0;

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
            <CreditCard className="text-primary shrink-0" size={28} /> Company Expenses
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Track shoots, events, software, travel, and operational spending against collected revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchExpensesData}
            className="p-2.5 bg-surface border border-border rounded-xl text-gray-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh Expenses"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin text-primary' : ''} />
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 bg-primary hover:bg-primary/90 text-white text-xs sm:text-sm font-semibold rounded-xl inline-flex items-center gap-2 shadow-lg shadow-primary/20 transition-colors cursor-pointer"
          >
            <Plus size={16} /> Add Expense
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Expenses</span>
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400">
              <TrendingDown size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-400">
            ₹{(summary.totalExpenses || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Across {summary.expenseCount || 0} recorded entries
          </p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Top Category</span>
            <div className="p-2 rounded-xl bg-primary/15 text-primary">
              <Tag size={16} />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white truncate">
            {summary.topCategory ? summary.topCategory.category : '—'}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {summary.topCategory
              ? `₹${(summary.topCategory.amount || 0).toLocaleString('en-IN')} (${summary.topCategory.count} items)`
              : 'No expenses recorded yet'}
          </p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Net Profit (Revenue - Expenses)
            </span>
            <div
              className={`p-2 rounded-xl ${
                netProfitPositive
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              <TrendingUp size={16} />
            </div>
          </div>
          <p
            className={`text-2xl font-extrabold ${
              netProfitPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netProfitPositive ? '' : '-'}₹
            {Math.abs(summary.netProfit || 0).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Collected Revenue: ₹{(summary.collectedRevenue || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Category Pie Chart + Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-surface border border-border rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <PieChartIcon size={16} className="text-primary" /> Expense Distribution by Category
            </h2>
          </div>

          {pieData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-gray-500">
              Add an expense to view category breakdown.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={58}
                    outerRadius={94}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="rgba(10,28,61,0.8)" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Spent']}
                    contentStyle={{
                      backgroundColor: '#0A1C3D',
                      border: '1px solid rgba(145, 210, 244, 0.25)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-surface border border-border rounded-2xl p-5 shadow-lg flex flex-col">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
            Category Totals
          </h2>
          {pieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-500">
              No category spend data yet.
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-64 pr-1">
              {pieData.map((cat) => {
                const pct =
                  summary.totalExpenses > 0
                    ? Math.round((cat.value / summary.totalExpenses) * 100)
                    : 0;
                return (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-200 font-medium flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                      <span className="font-mono font-semibold text-white">
                        ₹{cat.value.toLocaleString('en-IN')}{' '}
                        <span className="text-gray-500 font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-background overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Category Filters */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search by reason, client, project, reference no, or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-gray-200 focus:outline-none focus:border-primary"
        >
          <option value="All">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Expenses Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-x-auto shadow-xl">
        <table className="w-full text-left text-xs min-w-[920px]">
          <thead className="bg-background border-b border-border text-gray-400 uppercase text-[11px] tracking-wider">
            <tr>
              <th className="py-3.5 px-4">Date</th>
              <th className="py-3.5 px-4">Reason / Title</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Client / Project</th>
              <th className="py-3.5 px-4 text-right">Amount</th>
              <th className="py-3.5 px-4">Method</th>
              <th className="py-3.5 px-4 text-center">Proof</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-gray-400">
                  <Loader2 size={24} className="animate-spin mx-auto text-primary mb-2" />
                  Loading expenses...
                </td>
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-gray-400">
                  No expenses match your filter. Click &ldquo;Add Expense&rdquo; to record one.
                </td>
              </tr>
            ) : (
              expenses.map((exp) => {
                const catColor = CATEGORY_COLORS[exp.category] || '#64748B';
                return (
                  <tr key={exp._id} className="hover:bg-background/40 transition-colors">
                    <td className="py-3.5 px-4 text-gray-300 whitespace-nowrap">
                      {formatDate(exp.date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-white">{exp.title}</p>
                      {exp.notes && (
                        <p className="text-[11px] text-gray-400 truncate max-w-xs">{exp.notes}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                        style={{
                          color: catColor,
                          borderColor: `${catColor}44`,
                          backgroundColor: `${catColor}1A`,
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: catColor }}
                        />
                        {exp.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {exp.client || exp.project ? (
                        <div className="space-y-0.5">
                          {exp.client && (
                            <p className="text-gray-200 font-medium">{exp.client.companyName}</p>
                          )}
                          {exp.project && (
                            <p className="text-[11px] text-primary">{exp.project.projectName}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-500">General / Overhead</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-400 whitespace-nowrap">
                      ₹{(Number(exp.amount) || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      <p>{exp.paymentMethod || '—'}</p>
                      {exp.referenceNo && (
                        <p className="text-[10px] text-gray-500">{exp.referenceNo}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {exp.proofUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewProof({
                              url: exp.proofUrl,
                              title: `${exp.title} — ₹${(Number(exp.amount) || 0).toLocaleString('en-IN')}`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-background border border-border hover:border-primary text-primary transition-colors cursor-pointer"
                          title="View Receipt / Proof"
                        >
                          <img
                            src={exp.proofUrl}
                            alt="Receipt"
                            className="w-5 h-5 rounded object-cover"
                          />
                          <Eye size={13} />
                        </button>
                      ) : (
                        <span className="text-gray-600 text-[11px]">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp)}
                        className="p-2 rounded-lg text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete Expense"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Expense Modal */}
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
                  <CreditCard size={20} className="text-primary" /> Record Company Expense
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
                      Title / Reason *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Camera Lens Rental, Adobe CC, Travel"
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Link Client (Optional)
                    </label>
                    <select
                      value={clientId}
                      onChange={(e) => {
                        setClientId(e.target.value);
                        setProjectId('');
                      }}
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    >
                      <option value="">None (General Expense)</option>
                      {clients.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.companyName} ({c.division || 'JM Creations'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Link Project (Optional)
                    </label>
                    <select
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    >
                      <option value="">None</option>
                      {filteredProjects.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.projectName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="1500"
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-300 mb-1.5">
                      Date *
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                      required
                    />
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
                      placeholder="Bill / UTR No"
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-sm text-white focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Receipt / Screenshot Proof Upload */}
                <div className="p-4 rounded-xl bg-background border border-border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-primary" /> Receipt / Proof Screenshot
                    </label>
                    <label className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                      <Upload size={13} /> Upload Receipt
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
                    placeholder="Or paste receipt image URL..."
                    className="w-full px-3.5 py-2 bg-surface border border-border rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                  />

                  {proofUrl && (
                    <div className="flex items-center gap-3 pt-1">
                      <img
                        src={proofUrl}
                        alt="Receipt proof preview"
                        className="w-16 h-16 rounded-lg object-cover border border-border bg-black/40"
                      />
                      <div className="text-xs text-gray-400 flex-1 min-w-0">
                        <p className="text-emerald-400 font-medium">Receipt attached</p>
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
                    placeholder="Additional details about this expense..."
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
                    Save Expense
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Proof Lightbox */}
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

export default Expenses;
