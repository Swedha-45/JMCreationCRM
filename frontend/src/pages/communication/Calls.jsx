import { useState, useEffect, useMemo } from 'react';
import {
  Phone,
  PhoneOutgoing,
  Search,
  Plus,
  Trash2,
  X,
  Loader2,
  Calendar,
  Clock,
  FileText,
  Building2,
} from 'lucide-react';
import api from '../../api/axios';

const Calls = () => {
  const [calls, setCalls] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  // Log Call Modal State
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [callForm, setCallForm] = useState({
    clientId: '',
    date: new Date().toISOString().split('T')[0],
    duration: '15 mins',
    notes: '',
  });

  const fetchCallData = async () => {
    setLoading(true);
    try {
      const [callsRes, clientsRes] = await Promise.all([
        api.get('/calls'),
        api.get('/clients').catch(() => ({ data: { data: [] } })),
      ]);
      setCalls(callsRes.data?.data || []);
      setClients(clientsRes.data?.data || []);
    } catch (err) {
      console.error('Failed to load call logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCallData();
  }, []);

  const filteredCalls = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return calls;
    return calls.filter((c) => {
      const company = (c.clientId?.companyName || '').toLowerCase();
      const contact = (c.clientId?.contactPerson || '').toLowerCase();
      const notes = (c.notes || '').toLowerCase();
      const loggedBy = (c.loggedBy?.name || '').toLowerCase();
      return (
        company.includes(q) ||
        contact.includes(q) ||
        notes.includes(q) ||
        loggedBy.includes(q)
      );
    });
  }, [calls, searchTerm]);

  const handleLogCall = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!callForm.clientId) {
      setFormError('Please select a client.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/calls', {
        clientId: callForm.clientId,
        date: callForm.date,
        duration: callForm.duration.trim(),
        notes: callForm.notes.trim(),
      });
      if (res.data?.data) {
        setCalls((prev) => [res.data.data, ...prev]);
      }
      setIsLogModalOpen(false);
      setCallForm({
        clientId: '',
        date: new Date().toISOString().split('T')[0],
        duration: '15 mins',
        notes: '',
      });
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to log call.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCall = async (callId) => {
    if (!window.confirm('Are you sure you want to delete this call log?')) return;
    setDeletingId(callId);
    try {
      await api.delete(`/calls/${callId}`);
      setCalls((prev) => prev.filter((c) => c._id !== callId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete call log.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
            <Phone className="text-primary" size={26} />
            Outbound Calls
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Client call logs and communication history from the database.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsLogModalOpen(true)}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-medium text-sm rounded-xl flex items-center gap-2 shadow-lg shadow-primary/20 transition-all self-start sm:self-auto cursor-pointer"
        >
          <Plus size={18} /> Log Call
        </button>
      </div>

      <div className="bg-surface border border-border rounded-2xl shadow-xl overflow-hidden">
        <div className="p-4 border-b border-border flex justify-between items-center bg-background/50">
          <div className="relative w-full sm:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              size={16}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search call logs..."
              className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-lg text-sm text-white focus:border-primary"
            />
          </div>
        </div>

        <div className="divide-y divide-border">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-sm text-gray-400">
              <Loader2 size={18} className="animate-spin text-primary" />
              Loading call logs...
            </div>
          ) : filteredCalls.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-400">
              {calls.length === 0
                ? 'No call logs recorded in the database yet. Click "Log Call" to add one.'
                : 'No call logs match your search.'}
            </div>
          ) : (
            filteredCalls.map((call) => (
              <div
                key={call._id}
                className="p-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 hover:bg-white/[0.02]"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center border bg-background border-border shrink-0">
                    <PhoneOutgoing size={16} className="text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-white truncate">
                      {call.clientId?.companyName || 'Client'}
                    </h4>
                    <p className="text-xs text-gray-400">
                      {call.clientId?.contactPerson || 'Contact'} &bull; {call.date} &bull; Logged by {call.loggedBy?.name || 'Staff'}
                    </p>
                    <p className="text-xs text-gray-300 mt-1 break-words">{call.notes}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-xs text-primary font-mono font-semibold bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg">
                    {call.duration}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCall(call._id)}
                    disabled={deletingId === call._id}
                    title="Delete Call Log"
                    className="p-2 text-red-400 hover:text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {deletingId === call._id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Log Call Modal */}
      {isLogModalOpen && (
        <div
          onClick={() => setIsLogModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Phone size={18} className="text-primary" /> Log Client Call
              </h2>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleLogCall} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
                  <Building2 size={13} className="text-primary" /> Client
                </label>
                <select
                  required
                  value={callForm.clientId}
                  onChange={(e) => setCallForm((prev) => ({ ...prev, clientId: e.target.value }))}
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white"
                >
                  <option value="">-- Select Client --</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.companyName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
                    <Calendar size={13} className="text-primary" /> Date
                  </label>
                  <input
                    type="date"
                    required
                    value={callForm.date}
                    onChange={(e) => setCallForm((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
                    <Clock size={13} className="text-primary" /> Duration
                  </label>
                  <input
                    type="text"
                    required
                    value={callForm.duration}
                    onChange={(e) => setCallForm((prev) => ({ ...prev, duration: e.target.value }))}
                    placeholder="e.g. 15 mins"
                    className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1.5 flex items-center gap-1.5">
                  <FileText size={13} className="text-primary" /> Discussion Notes
                </label>
                <textarea
                  rows={3}
                  required
                  value={callForm.notes}
                  onChange={(e) => setCallForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Enter call summary..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-xl text-sm text-white resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border text-gray-300 hover:text-white text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  Save Call
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Calls;
