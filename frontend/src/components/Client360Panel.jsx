import { useMemo, useState } from 'react';
import api from '../api/axios';
import {
  Building2,
  Phone,
  Mail,
  Receipt,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Layers,
  Briefcase,
  Users,
  FileText,
  Download,
  ExternalLink,
  X,
  Loader2,
  RefreshCw,
  PhoneCall,
  Calendar,
  Clock,
  CheckSquare,
  Pencil,
} from 'lucide-react';

const STAGE_BADGE_STYLES = {
  Planning: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Development: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  Testing: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Deployment: 'bg-primary/15 text-primary border-primary/35',
  Completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'On Hold': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const Client360Panel = ({
  data,
  loading = false,
  onRefresh,
  readOnly = true,
  onGenerateInvoice,
  onEditClient,
}) => {
  const [viewingDocId, setViewingDocId] = useState(null);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [activePdfModal, setActivePdfModal] = useState(null);

  const client = data?.client || {};
  const services = useMemo(
    () => (Array.isArray(data?.services) ? data.services : []),
    [data?.services]
  );
  const projects = useMemo(
    () => (Array.isArray(data?.projects) ? data.projects : []),
    [data?.projects]
  );
  const tasks = useMemo(
    () => (Array.isArray(data?.tasks) ? data.tasks : []),
    [data?.tasks]
  );
  const documents = useMemo(
    () =>
      Array.isArray(data?.documents)
        ? data.documents
        : Array.isArray(data?.invoices)
        ? data.invoices
        : [],
    [data?.documents, data?.invoices]
  );
  const callLogs = useMemo(
    () => (Array.isArray(data?.callLogs) ? data.callLogs : []),
    [data?.callLogs]
  );

  // UseMemo calculation for Financial Overview, Task Completion & Assigned Members
  const computedSummary = useMemo(() => {
    const serviceTotals = services.reduce(
      (acc, s) => {
        acc.agreed += Number(s.agreedPrice) || 0;
        acc.paid += Number(s.paidAmount) || 0;
        return acc;
      },
      { agreed: 0, paid: 0 }
    );
    const projectTotals = projects.reduce(
      (acc, p) => {
        acc.agreed += Number(p.budget) || 0;
        acc.paid += Number(p.paidAmount) || 0;
        return acc;
      },
      { agreed: 0, paid: 0 }
    );

    const totalAgreed =
      data?.summary?.totalAgreed ??
      (services.length > 0 ? serviceTotals.agreed : projectTotals.agreed);
    const totalPaid =
      data?.summary?.totalPaid ??
      (services.length > 0 ? serviceTotals.paid : projectTotals.paid);
    const totalPending =
      data?.summary?.totalPending ?? Math.max(0, totalAgreed - totalPaid);
    const paymentPercent =
      data?.summary?.paymentPercent ??
      (totalAgreed > 0 ? Math.min(100, Math.round((totalPaid / totalAgreed) * 100)) : 0);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(
      (t) => String(t.status || '').toLowerCase() === 'completed'
    ).length;
    const workProgressPercent =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Deduplicated assigned team members
    const memberMap = new Map();
    const registerMember = (member) => {
      if (!member || typeof member !== 'object') return;
      const key = String(member._id || member.email || member.name || '');
      if (!key || memberMap.has(key)) return;
      memberMap.set(key, {
        _id: member._id || key,
        name: member.name || 'Team Member',
        email: member.email || '',
        role: member.role || 'staff',
      });
    };

    if (Array.isArray(data?.assignedMembers)) {
      data.assignedMembers.forEach(registerMember);
    }
    services.forEach((s) => registerMember(s.personInCharge));
    projects.forEach((p) => {
      if (Array.isArray(p.assignedTeam)) {
        p.assignedTeam.forEach(registerMember);
      }
    });

    return {
      totalAgreed,
      totalPaid,
      totalPending,
      paymentPercent,
      totalTasks,
      completedTasks,
      workProgressPercent,
      assignedMembers: Array.from(memberMap.values()),
    };
  }, [data, services, projects, tasks]);

  // Unified Work & Project Items with per-item task completion
  const workItems = useMemo(() => {
    const items = [];

    projects.forEach((proj) => {
      const projTasks = tasks.filter((t) => {
        const taskProjId = t.project?._id || t.project;
        if (taskProjId && String(taskProjId) === String(proj._id)) return true;
        return false;
      });
      const done = projTasks.filter(
        (t) => String(t.status || '').toLowerCase() === 'completed'
      ).length;
      const total = projTasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      items.push({
        id: `proj-${proj._id}`,
        kind: 'Project',
        name: proj.projectName,
        type: proj.projectType || 'Other',
        stage: proj.stage || 'Development',
        team: Array.isArray(proj.assignedTeam) ? proj.assignedTeam : [],
        budget: Number(proj.budget) || 0,
        paidAmount: Number(proj.paidAmount) || 0,
        deadline: proj.deadline,
        doneTasks: done,
        totalTasks: total,
        taskPercent: pct,
      });
    });

    services.forEach((srv, idx) => {
      const srvNameLower = String(srv.serviceName || '').toLowerCase().trim();
      const srvTasks = tasks.filter((t) => {
        if (!srvNameLower) return false;
        const titleLower = String(t.title || '').toLowerCase();
        const descLower = String(t.description || '').toLowerCase();
        return titleLower.includes(srvNameLower) || descLower.includes(srvNameLower);
      });
      const done = srvTasks.filter(
        (t) => String(t.status || '').toLowerCase() === 'completed'
      ).length;
      const total = srvTasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      items.push({
        id: `srv-${srv._id || idx}`,
        kind: 'Service',
        name: srv.serviceName,
        type: client.category || 'Contracted Service',
        stage: srv.status || 'Active',
        team: srv.personInCharge ? [srv.personInCharge] : [],
        budget: Number(srv.agreedPrice) || 0,
        paidAmount: Number(srv.paidAmount) || 0,
        deadline: srv.deadline,
        doneTasks: done,
        totalTasks: total,
        taskPercent: pct,
      });
    });

    return items;
  }, [projects, services, tasks, client.category]);

  const handleViewPDF = async (doc) => {
    setViewingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, { responseType: 'blob' });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const fileURL = URL.createObjectURL(file);
      setActivePdfModal({
        url: fileURL,
        invoiceNo: doc.invoiceNo,
        templateType: doc.templateType,
        totalAmount: doc.totalAmount,
      });
    } catch (err) {
      console.error('Failed to load PDF preview:', err);
      alert('Failed to preview document PDF. Please try downloading it instead.');
    } finally {
      setViewingDocId(null);
    }
  };

  const handleDownloadPDF = async (doc) => {
    setDownloadingDocId(doc._id);
    try {
      const res = await api.get(`/documents/${doc._id}/pdf`, { responseType: 'blob' });
      const file = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.invoiceNo || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download PDF:', err);
      alert('Failed to download invoice PDF.');
    } finally {
      setDownloadingDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Client Details & Action Strip */}
      <div className="bg-surface/90 border border-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Building2 size={18} className="text-primary shrink-0" />
              <h2 className="text-lg sm:text-xl font-bold text-white truncate">
                {client.companyName || 'Client Account'}
              </h2>
              {client.division && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary border border-primary/30">
                  {client.division}
                </span>
              )}
              {client.category && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-background border border-border text-gray-300">
                  {client.category}
                </span>
              )}
              {client.priority && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-background border border-border text-gray-300">
                  {client.priority} Priority
                </span>
              )}
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  client.status === 'Cancelled'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}
              >
                {client.status || 'Active'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-gray-400">
              <span className="flex items-center gap-1.5">
                <Users size={13} className="text-primary shrink-0" />
                <strong className="text-gray-200">{client.contactPerson || 'N/A'}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Mail size={13} className="text-primary shrink-0" />
                <span className="font-mono text-gray-300">{client.email || 'N/A'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Phone size={13} className="text-primary shrink-0" />
                <span className="text-gray-300">{client.phone || 'N/A'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Receipt size={13} className="text-primary shrink-0" />
                GSTIN: <span className="font-mono text-gray-300">{client.gstId || 'N/A'}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="px-3.5 py-2 rounded-xl bg-background hover:bg-white/5 border border-border text-gray-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin text-primary' : 'text-primary'} />
                Refresh 360 Data
              </button>
            )}

            {!readOnly && onEditClient && (
              <button
                type="button"
                onClick={onEditClient}
                className="px-3.5 py-2 rounded-xl bg-background hover:bg-white/5 border border-border text-gray-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil size={13} /> Edit Client
              </button>
            )}

            {!readOnly && onGenerateInvoice && (
              <button
                type="button"
                onClick={onGenerateInvoice}
                className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileText size={13} /> Generate Invoice
              </button>
            )}
          </div>
        </div>

        {/* Assigned Team Avatars Strip */}
        <div className="pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold flex items-center gap-1.5 mr-1">
              <Users size={13} className="text-primary" /> Assigned Team:
            </span>
            {computedSummary.assignedMembers.length === 0 ? (
              <span className="text-xs text-gray-500 italic">No team members assigned yet</span>
            ) : (
              computedSummary.assignedMembers.map((member) => (
                <span
                  key={member._id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-background border border-border text-xs text-gray-200"
                >
                  <span className="w-5 h-5 rounded-full bg-primary/15 border border-primary/30 text-primary text-[10px] font-bold flex items-center justify-center">
                    {getInitials(member.name)}
                  </span>
                  <span className="font-medium">{member.name}</span>
                  <span className="text-[10px] text-gray-400 capitalize">({member.role})</span>
                </span>
              ))
            )}
          </div>

          <span className="text-xs text-gray-400">
            Tasks Progress:{' '}
            <strong className="text-white">
              {computedSummary.completedTasks}/{computedSummary.totalTasks} Done
            </strong>{' '}
            ({computedSummary.workProgressPercent}%)
          </span>
        </div>
      </div>

      {/* SECTION 1: Financial Overview Card */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <IndianRupee size={18} className="text-primary shrink-0" />
            Financial Overview
          </h3>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/15 text-primary border border-primary/30">
            {computedSummary.paymentPercent}% Collected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-background border border-border">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Total Agreed
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              ₹{computedSummary.totalAgreed.toLocaleString('en-IN')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-background border border-border">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Total Paid
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-400 mt-1">
              ₹{computedSummary.totalPaid.toLocaleString('en-IN')}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-background border border-border">
            <span className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Total Pending
            </span>
            <p className="text-xl sm:text-2xl font-extrabold text-amber-400 mt-1">
              ₹{computedSummary.totalPending.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-gray-400">
            <span>Payment Fulfillment Progress</span>
            <span className="text-white font-semibold">{computedSummary.paymentPercent}%</span>
          </div>
          <div className="w-full h-2.5 bg-background rounded-full overflow-hidden border border-border">
            <div
              className="h-full bg-gradient-to-r from-primary to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${computedSummary.paymentPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* SECTION 2: Work & Project Status Card */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <Layers size={18} className="text-primary shrink-0" />
            Work &amp; Project Status
          </h3>
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <span>{projects.length} Projects</span>
            <span>•</span>
            <span>{services.length} Services</span>
            <span>•</span>
            <span className="text-primary font-semibold">
              {computedSummary.completedTasks}/{computedSummary.totalTasks} Tasks Done
            </span>
          </div>
        </div>

        {/* Overall Task Progress Bar */}
        {computedSummary.totalTasks > 0 && (
          <div className="p-3.5 rounded-xl bg-background border border-border space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-300 font-medium flex items-center gap-1.5">
                <CheckSquare size={14} className="text-primary" /> Overall Deliverable Tasks Progress
              </span>
              <span className="font-bold text-white">
                {computedSummary.completedTasks}/{computedSummary.totalTasks} Tasks Done -{' '}
                {computedSummary.workProgressPercent}%
              </span>
            </div>
            <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-border">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${computedSummary.workProgressPercent}%` }}
              />
            </div>
          </div>
        )}

        {workItems.length === 0 ? (
          <div className="p-8 text-center bg-background/60 border border-border rounded-xl text-gray-500 text-sm italic">
            No projects assigned yet for this client.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workItems.map((item) => {
              const stageClass =
                STAGE_BADGE_STYLES[item.stage] || STAGE_BADGE_STYLES.Development;
              const taskBarWidth =
                item.totalTasks > 0
                  ? item.taskPercent
                  : computedSummary.totalTasks > 0
                  ? computedSummary.workProgressPercent
                  : 0;
              const taskLabel =
                item.totalTasks > 0
                  ? `${item.doneTasks}/${item.totalTasks} Tasks Done - ${item.taskPercent}%`
                  : computedSummary.totalTasks > 0
                  ? `Client Tasks: ${computedSummary.completedTasks}/${computedSummary.totalTasks} Done - ${computedSummary.workProgressPercent}%`
                  : 'No tasks linked yet';

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-background border border-border flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-bold text-white text-sm truncate">{item.name}</h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="px-2 py-0.5 rounded bg-surface border border-border text-[10px] font-medium text-gray-300">
                            {item.type}
                          </span>
                          <span className="text-[10px] text-gray-500 uppercase font-semibold">
                            {item.kind}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${stageClass}`}
                      >
                        {item.stage}
                      </span>
                    </div>

                    {/* Assigned Team Avatars & Names */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {item.team.length === 0 ? (
                        <span className="text-[11px] text-gray-500 italic">Unassigned</span>
                      ) : (
                        item.team.map((member, mIdx) => (
                          <span
                            key={member?._id || mIdx}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface border border-border text-[11px] text-gray-200"
                          >
                            <span className="w-4 h-4 rounded-full bg-primary/20 text-primary text-[9px] font-bold flex items-center justify-center">
                              {getInitials(member?.name)}
                            </span>
                            <span>{member?.name || 'Member'}</span>
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Task Completion Bar */}
                  <div className="space-y-1.5 pt-2 border-t border-border/60">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-gray-400">Task Progress</span>
                      <span className="text-gray-200 font-semibold">{taskLabel}</span>
                    </div>
                    <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden border border-border">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${taskBarWidth}%` }}
                      />
                    </div>
                    {item.deadline && (
                      <div className="text-[11px] text-gray-400 flex items-center gap-1 pt-0.5">
                        <Clock size={11} className="text-primary" />
                        Deadline:{' '}
                        {new Date(item.deadline).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 3 & 4: Documents/Invoices + Activity/Call Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 3: Recent Documents & Invoices */}
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <FileText size={18} className="text-primary shrink-0" />
              Recent Documents &amp; Invoices
            </h3>
            <span className="text-xs text-gray-400">{documents.length} records</span>
          </div>

          {documents.length === 0 ? (
            <div className="p-8 text-center bg-background/60 border border-border rounded-xl text-gray-500 text-sm italic">
              No invoices generated yet.
            </div>
          ) : (
            <div className="bg-background border border-border rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-gray-400 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-3.5">Invoice</th>
                    <th className="py-3 px-3.5">Date</th>
                    <th className="py-3 px-3.5">Amount</th>
                    <th className="py-3 px-3.5">Status</th>
                    <th className="py-3 px-3.5 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {documents.map((doc) => {
                    const totalAmt = Number(doc.totalAmount) || 0;
                    const paidAmt = Number(doc.paidAmount) || 0;
                    const isPaid = totalAmt > 0 && paidAmt >= totalAmt;

                    return (
                      <tr key={doc._id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-3.5">
                          <div className="font-semibold text-white whitespace-nowrap">
                            {doc.invoiceNo}
                          </div>
                          <div className="text-[10px] text-gray-500 capitalize">
                            {doc.templateType?.replace(/_/g, ' ') || 'Document'}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-gray-400 whitespace-nowrap">
                          {doc.date}
                        </td>
                        <td className="py-3 px-3.5 font-bold text-white whitespace-nowrap">
                          ₹{totalAmt.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              isPaid
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {isPaid ? 'Paid' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleViewPDF(doc)}
                              disabled={viewingDocId === doc._id}
                              title="View PDF"
                              className="px-2 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {viewingDocId === doc._id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <FileText size={12} />
                              )}
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadPDF(doc)}
                              disabled={downloadingDocId === doc._id}
                              title="Download PDF"
                              className="p-1.5 rounded-lg bg-surface hover:bg-white/10 border border-border text-gray-300 hover:text-white cursor-pointer disabled:opacity-50"
                            >
                              {downloadingDocId === doc._id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Download size={12} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECTION 4: Recent Activity & Call Logs */}
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <PhoneCall size={18} className="text-primary shrink-0" />
              Recent Activity &amp; Call Logs
            </h3>
            <span className="text-xs text-gray-400">{callLogs.length} logs</span>
          </div>

          {callLogs.length === 0 ? (
            <div className="p-8 text-center bg-background/60 border border-border rounded-xl text-gray-500 text-sm italic">
              No call logs recorded yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
              {callLogs.map((log) => (
                <div
                  key={log._id}
                  className="p-3.5 rounded-xl bg-background border border-border space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white flex items-center gap-1.5">
                      <Calendar size={12} className="text-primary" />
                      {log.date || 'Recent'}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-gray-400">
                      <span className="px-2 py-0.5 rounded bg-surface border border-border text-primary font-medium">
                        {log.duration || 'N/A'}
                      </span>
                      <span>
                        Logged by{' '}
                        <strong className="text-gray-200">
                          {log.loggedBy?.name || 'Team Member'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-300 leading-relaxed">{log.notes}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Embedded PDF Viewer Modal */}
      {activePdfModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            window.URL.revokeObjectURL(activePdfModal.url);
            setActivePdfModal(null);
          }}
        >
          <div
            className="bg-surface border border-border rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border bg-background shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-white text-sm truncate">
                    {activePdfModal.invoiceNo}
                  </h4>
                  <p className="text-xs text-gray-400 capitalize truncate">
                    {activePdfModal.templateType?.replace(/_/g, ' ')} • ₹
                    {Number(activePdfModal.totalAmount || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activePdfModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-surface hover:bg-white/10 border border-border rounded-lg text-xs font-medium text-gray-300 hover:text-white inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={13} /> Open
                </a>
                <a
                  href={activePdfModal.url}
                  download={`${activePdfModal.invoiceNo || 'invoice'}.pdf`}
                  className="px-3 py-1.5 bg-primary/15 hover:bg-primary/25 border border-primary/30 rounded-lg text-xs font-medium text-primary inline-flex items-center gap-1.5"
                >
                  <Download size={13} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.URL.revokeObjectURL(activePdfModal.url);
                    setActivePdfModal(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 w-full bg-neutral-900">
              <iframe
                src={activePdfModal.url}
                title={`PDF Preview ${activePdfModal.invoiceNo}`}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Client360Panel;
