import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  Send,
  MessageSquareCheck,
  Sparkles,
  AlertTriangle,
  BookOpen,
  Calendar,
  Loader2,
  UserCheck,
  CheckCircle2,
  Users,
} from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { LIQUID_EASE } from '../../utils/motion';

const LOG_TYPE_CONFIG = {
  Win: {
    dotClass: 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.6)]',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    icon: Sparkles,
  },
  Blocker: {
    dotClass: 'bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.6)]',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    icon: AlertTriangle,
  },
  'Daily Log': {
    dotClass: 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]',
    badgeClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    icon: BookOpen,
  },
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDateTime = (dateValue) => {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const InternshipHub = () => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const currentUserId = user?._id || user?.id;
  const isDirector = user?.role === 'director';
  const isIntern = user?.role === 'intern';

  // Left Pane: Intern list state
  const [interns, setInterns] = useState([]);
  const [loadingInterns, setLoadingInterns] = useState(true);
  const [selectedIntern, setSelectedIntern] = useState(null);

  // Right Pane: Logbook state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState('');

  // Intern Log Form State
  const [logType, setLogType] = useState('Daily Log');
  const [logContent, setLogContent] = useState('');
  const [submittingLog, setSubmittingLog] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Director Feedback Drafts per logId
  const [feedbackDrafts, setFeedbackDrafts] = useState({});
  const [savingFeedbackId, setSavingFeedbackId] = useState(null);

  // Fetch interns from /api/users?role=intern
  useEffect(() => {
    let mounted = true;
    const fetchInterns = async () => {
      setLoadingInterns(true);
      try {
        const res = await api.get('/users?role=intern');
        const list = res.data?.data || [];

        if (!mounted) return;

        if (isIntern) {
          // Interns only access their own logbook
          const selfIntern =
            list.find((item) => String(item._id) === String(currentUserId)) ||
            (currentUserId ? { ...user, _id: currentUserId } : null);
          const ownList = selfIntern ? [selfIntern] : [];
          setInterns(ownList);
          setSelectedIntern(selfIntern || null);
        } else {
          setInterns(list);
          if (list.length > 0) {
            setSelectedIntern(list[0]);
          }
        }
      } catch (err) {
        console.error('Failed to fetch interns:', err);
        if (mounted && isIntern && currentUserId) {
          const fallbackUser = { ...user, _id: currentUserId };
          setInterns([fallbackUser]);
          setSelectedIntern(fallbackUser);
        }
      } finally {
        if (mounted) setLoadingInterns(false);
      }
    };

    fetchInterns();
    return () => {
      mounted = false;
    };
  }, [currentUserId, isIntern, user]);

  // Fetch logs whenever selectedIntern changes
  const fetchInternLogs = useCallback(async (internId) => {
    if (!internId) {
      setLogs([]);
      return;
    }
    setLoadingLogs(true);
    setLogsError('');
    try {
      const res = await api.get(`/interns/logs/${internId}`);
      setLogs(res.data?.data || []);
    } catch (err) {
      console.error('Failed to fetch intern logs:', err);
      setLogsError(err.response?.data?.message || 'Could not load logbook entries.');
      setLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    if (selectedIntern?._id) {
      fetchInternLogs(selectedIntern._id);
    }
  }, [selectedIntern, fetchInternLogs]);

  // Intern: Submit new log
  const handleCreateLog = async (e) => {
    e.preventDefault();
    if (!logContent.trim()) {
      setSubmitError('Please write an update before submitting.');
      return;
    }

    setSubmittingLog(true);
    setSubmitError('');
    try {
      const res = await api.post('/interns/log', {
        type: logType,
        content: logContent.trim(),
      });
      if (res.data?.data) {
        setLogs((prev) => [res.data.data, ...prev]);
      }
      setLogContent('');
      setLogType('Daily Log');
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Failed to submit log entry.');
    } finally {
      setSubmittingLog(false);
    }
  };

  // Director: Save mentor feedback on a log
  const handleSaveFeedback = async (logId) => {
    const draft = (feedbackDrafts[logId] || '').trim();
    if (!draft) return;

    setSavingFeedbackId(logId);
    try {
      const res = await api.put(`/interns/log/${logId}`, { feedback: draft });
      const updated = res.data?.data;
      setLogs((prev) =>
        prev.map((item) =>
          item._id === logId
            ? updated || { ...item, feedback: draft }
            : item
        )
      );
      setFeedbackDrafts((prev) => {
        const next = { ...prev };
        delete next[logId];
        return next;
      });
    } catch (err) {
      console.error('Failed to save feedback:', err);
    } finally {
      setSavingFeedbackId(null);
    }
  };

  return (
    <div className="text-white max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Briefcase className="text-primary" size={28} />
            Internship Hub
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {isDirector
              ? 'Mentor interns, review daily progress, and unblock obstacles through the logbook.'
              : isIntern
              ? 'Share your daily wins, progress logs, and blockers directly with your mentor.'
              : 'View intern profiles, daily progress logs, and mentorship timelines.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-gray-300 bg-surface border border-border px-3.5 py-2 rounded-xl self-start sm:self-auto">
          <Users size={15} className="text-primary" />
          <span>{interns.length} Active {interns.length === 1 ? 'Intern' : 'Interns'}</span>
        </div>
      </div>

      {/* Main 2-Pane Layout (Stacked on Mobile, 2 Columns on Desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANE: Intern List */}
        <aside className="lg:col-span-4 bg-surface border border-border rounded-2xl p-4">
          <div className="flex items-center justify-between px-2 pb-3 mb-3 border-b border-border">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
              {isIntern ? 'My Workspace' : 'Intern Directory'}
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-background border border-border text-gray-400">
              {interns.length}
            </span>
          </div>

          {loadingInterns ? (
            <div className="flex items-center justify-center py-12 text-gray-400 gap-2 text-sm">
              <Loader2 size={18} className="animate-spin text-primary" />
              Loading interns...
            </div>
          ) : interns.length === 0 ? (
            <div className="text-center py-10 px-4">
              <Users size={32} className="mx-auto text-gray-600 mb-2" />
              <p className="text-sm text-gray-400">No interns found in the directory.</p>
              <p className="text-xs text-gray-500 mt-1">
                Invite interns from the HR Directory to begin mentoring.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
              {interns.map((intern) => {
                const isSelected = selectedIntern?._id === intern._id;
                return (
                  <button
                    key={intern._id}
                    type="button"
                    onClick={() => setSelectedIntern(intern)}
                    className={`w-full flex items-center gap-3.5 p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${isSelected
                        ? 'bg-primary/10 border-primary text-white shadow-[0_0_20px_rgba(14,165,233,0.12)]'
                        : 'bg-background/60 border-border text-gray-300 hover:border-primary/40 hover:bg-background'
                      }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 border ${isSelected
                          ? 'bg-primary text-background border-primary'
                          : 'bg-surface text-primary border-border'
                        }`}
                    >
                      {getInitials(intern.name)}
                    </div>

                    {/* Name & Email */}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-white truncate">
                        {intern.name}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {intern.email || 'Active Intern'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* RIGHT PANE: Logbook */}
        <section className="lg:col-span-8 min-h-[420px]">
          <AnimatePresence mode="wait">
            {!selectedIntern ? (
              <motion.div
                key="empty-selection"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                transition={{ duration: 0.35, ease: LIQUID_EASE }}
                className="bg-surface border border-border rounded-2xl p-12 text-center"
              >
                <BookOpen size={40} className="mx-auto text-gray-600 mb-3" />
                <h3 className="text-lg font-semibold text-white">Select an Intern</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Choose an intern from the left pane to view their logbook and mentor notes.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key={selectedIntern._id}
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -10 }}
                transition={{ duration: 0.35, ease: LIQUID_EASE }}
                className="bg-surface border border-border rounded-2xl p-6 space-y-6"
              >
                {/* Logbook Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-border">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-primary/15 border border-primary/40 text-primary flex items-center justify-center font-bold text-base shrink-0">
                      {getInitials(selectedIntern.name)}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-white">
                        {selectedIntern.name}
                      </h2>
                      <p className="text-xs text-gray-400">
                        {selectedIntern.email || 'Mentorship Logbook'}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    <UserCheck size={14} />
                    Active Intern
                  </span>
                </div>

                {/* INTERN ROLE ONLY: Submit New Log Form */}
                {isIntern && (
                  <form
                    onSubmit={handleCreateLog}
                    className="bg-background border border-border rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="text-sm font-semibold text-white">
                        New Logbook Entry
                      </label>
                      <select
                        value={logType}
                        onChange={(e) => setLogType(e.target.value)}
                        className="text-sm bg-surface border border-border rounded-lg px-3 py-2 text-white focus:outline-none focus:border-primary"
                      >
                        <option value="Daily Log">Daily Log</option>
                        <option value="Win">Win</option>
                        <option value="Blocker">Blocker</option>
                      </select>
                    </div>

                    <textarea
                      rows={3}
                      value={logContent}
                      onChange={(e) => setLogContent(e.target.value)}
                      placeholder="What did you work on today? Share a win or ask for help on a blocker..."
                      className="w-full text-sm bg-surface border border-border rounded-xl p-3.5 text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
                    />

                    {submitError && (
                      <p className="text-xs text-rose-400">{submitError}</p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingLog || !logContent.trim()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-background font-semibold text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer"
                      >
                        {submittingLog ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Send size={16} />
                        )}
                        Submit Log
                      </button>
                    </div>
                  </form>
                )}

                {/* LOG TIMELINE (Chat Timeline Style) */}
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-5">
                    Growth Timeline ({logs.length})
                  </h3>

                  {loadingLogs ? (
                    <div className="flex items-center justify-center py-12 text-gray-400 gap-2 text-sm">
                      <Loader2 size={18} className="animate-spin text-primary" />
                      Loading logbook timeline...
                    </div>
                  ) : logsError ? (
                    <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                      {logsError}
                    </div>
                  ) : logs.length === 0 ? (
                    <div className="text-center py-12 bg-background/50 border border-dashed border-border rounded-xl">
                      <BookOpen size={30} className="mx-auto text-gray-600 mb-2" />
                      <p className="text-sm text-gray-400">
                        No logs recorded yet for {selectedIntern.name}.
                      </p>
                      {isIntern && (
                        <p className="text-xs text-gray-500 mt-1">
                          Use the form above to record your first Daily Log, Win, or Blocker.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="relative pl-7 space-y-6 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-border">
                      {logs.map((log) => {
                        const config =
                          LOG_TYPE_CONFIG[log.type] || LOG_TYPE_CONFIG['Daily Log'];
                        const TypeIcon = config.icon;
                        const hasFeedback = Boolean(log.feedback && log.feedback.trim());
                        const isSaving = savingFeedbackId === log._id;

                        return (
                          <div key={log._id} className="relative">
                            {/* Colored Timeline Dot */}
                            <span
                              className={`absolute -left-7 top-4 w-5 h-5 rounded-full border-4 border-surface ${config.dotClass}`}
                            />

                            {/* Chat-like Timeline Bubble */}
                            <div className="bg-background border border-border rounded-2xl p-5 space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.badgeClass}`}
                                >
                                  <TypeIcon size={13} />
                                  {log.type}
                                </span>

                                <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                                  <Calendar size={13} />
                                  {formatDateTime(log.createdAt)}
                                </span>
                              </div>

                              <p className="text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">
                                {log.content}
                              </p>

                              {/* Existing Feedback Box (Green Box) */}
                              {hasFeedback && (
                                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 space-y-1.5">
                                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                                    <CheckCircle2 size={14} />
                                    Director Feedback
                                  </div>
                                  <p className="text-sm text-emerald-100 whitespace-pre-wrap leading-relaxed">
                                    {log.feedback}
                                  </p>
                                </div>
                              )}

                              {/* Director Feedback Input (Shown if Director & no feedback exists yet) */}
                              {isDirector && !hasFeedback && (
                                <div className="pt-2 border-t border-border/70 space-y-2.5">
                                  <textarea
                                    rows={2}
                                    value={feedbackDrafts[log._id] || ''}
                                    onChange={(e) =>
                                      setFeedbackDrafts((prev) => ({
                                        ...prev,
                                        [log._id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Write mentorship feedback, guidance, or next steps..."
                                    className="w-full text-sm bg-surface border border-border rounded-xl p-3 text-white placeholder-gray-500 focus:outline-none focus:border-primary resize-none"
                                  />
                                  <div className="flex justify-end">
                                    <button
                                      type="button"
                                      disabled={
                                        isSaving ||
                                        !(feedbackDrafts[log._id] || '').trim()
                                      }
                                      onClick={() => handleSaveFeedback(log._id)}
                                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-background text-xs font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer"
                                    >
                                      {isSaving ? (
                                        <Loader2 size={14} className="animate-spin" />
                                      ) : (
                                        <MessageSquareCheck size={14} />
                                      )}
                                      Save Feedback
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
};

export default InternshipHub;
