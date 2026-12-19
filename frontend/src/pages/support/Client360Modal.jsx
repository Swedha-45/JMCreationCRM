import { useEffect, useState, useCallback } from 'react';
import api from '../../api/axios';
import Client360Panel from '../../components/Client360Panel';
import { X, Loader2, AlertCircle, Layers } from 'lucide-react';

const Client360Modal = ({
  isOpen,
  clientId,
  initialClient = null,
  onClose,
  onGenerateInvoice,
  onEditClient,
}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetch360Data = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/clients/${clientId}/360`);
      if (res.data?.data) {
        setData(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Client 360 dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    if (isOpen && clientId) {
      if (initialClient) {
        setData({
          client: initialClient,
          services: initialClient.services || [],
          projects: [],
          tasks: [],
          documents: [],
          callLogs: [],
        });
      }
      fetch360Data();
    }
  }, [isOpen, clientId, initialClient, fetch360Data]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-background border border-border rounded-t-2xl sm:rounded-2xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden pb-safe"
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-surface border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
              <Layers size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Client 360° Dashboard — {data?.client?.companyName || initialClient?.companyName || 'Client'}
              </h2>
              <p className="text-xs text-gray-400">
                Unified overview of financials, projects, deliverables, invoices, and activity logs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            title="Close 360 View"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !data ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-gray-400">
              <Loader2 size={30} className="animate-spin text-primary" />
              <p className="text-sm">Loading Client 360° intelligence...</p>
            </div>
          ) : (
            <Client360Panel
              data={data}
              loading={loading}
              onRefresh={fetch360Data}
              readOnly={false}
              onGenerateInvoice={
                onGenerateInvoice && data?.client
                  ? () => {
                      onClose();
                      onGenerateInvoice(data.client);
                    }
                  : undefined
              }
              onEditClient={
                onEditClient && data?.client
                  ? () => {
                      onClose();
                      onEditClient(data.client);
                    }
                  : undefined
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Client360Modal;
