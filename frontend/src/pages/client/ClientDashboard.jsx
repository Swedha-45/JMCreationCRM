import { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Client360Panel from '../../components/Client360Panel';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
  Eye,
} from 'lucide-react';

const ClientDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');

  const fetchDashboardData = useCallback(async (targetClientId = '') => {
    setLoading(true);
    setError('');
    try {
      const url = targetClientId
        ? `/client-dashboard?clientId=${targetClientId}`
        : '/client-dashboard';
      const res = await api.get(url);
      setData(res.data);
      if (res.data?.client?._id && !targetClientId) {
        setSelectedClientId(res.data.client._id);
      }
    } catch (err) {
      console.error('Failed to load client dashboard:', err);
      setError(err.response?.data?.message || 'Failed to load your client 360° portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleClientChange = (newClientId) => {
    setSelectedClientId(newClientId);
    fetchDashboardData(newClientId);
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-gray-400">
        <Loader2 className="w-8 h-8 animate-spin text-primary shrink-0" />
        <p className="text-sm">Loading your Client 360° Portal...</p>
      </div>
    );
  }

  const isDirector = data?.isDirector || user?.role === 'director';
  const clientsList = data?.clientsList || [];
  const client = data?.client || {};
  const clientDisplayName =
    client.contactPerson || client.companyName || user?.name || 'Valued Client';

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 sm:p-6 bg-surface border border-border rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {isDirector ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center gap-1">
                <Eye size={12} className="shrink-0" /> Director View • Client 360°
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                <ShieldCheck size={12} className="shrink-0" /> Client 360° Portal (Read Only)
              </span>
            )}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            {isDirector ? (
              <>
                360° Overview:{' '}
                <span className="text-primary">{client.companyName || clientDisplayName}</span>
              </>
            ) : (
              <>
                Welcome back, <span className="text-primary">{clientDisplayName}</span>
              </>
            )}
          </h1>
          <p className="text-gray-400 text-xs md:text-sm">
            {isDirector
              ? 'Unified client 360° dashboard covering projects, task progress, team assignments, invoices, and activity.'
              : 'Read-only 360° overview of your contracted projects, deliverable progress, team, invoices, and call history.'}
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
            type="button"
            onClick={() => fetchDashboardData(selectedClientId)}
            title="Refresh 360° data"
            className="p-2.5 bg-background hover:bg-white/5 border border-border text-gray-300 hover:text-white rounded-xl transition-colors shrink-0 flex items-center gap-2 text-xs font-medium cursor-pointer"
          >
            <RefreshCw size={15} className={`shrink-0 ${loading ? 'animate-spin text-primary' : 'text-primary'}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={18} className="shrink-0" /> {error}
        </div>
      )}

      {data?.message && !client._id && (
        <div className="p-4 bg-surface/60 border border-border rounded-xl text-xs text-gray-400">
          {data.message}
        </div>
      )}

      {/* Unified Client 360° Layout (Strictly Read-Only: no edit, no generate invoice, no delete) */}
      <Client360Panel
        data={data}
        loading={loading}
        onRefresh={() => fetchDashboardData(selectedClientId)}
        readOnly={true}
      />
    </div>
  );
};

export default ClientDashboard;
