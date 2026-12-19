const Project = require('../models/Project');
const Task = require('../models/Task');
const Document = require('../models/Document');
const CallLog = require('../models/CallLog');

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Aggregates complete 360° data for a single Client document:
 * client info, services, projects, tasks, documents, callLogs, summary metrics, and assignedMembers.
 */
const buildClient360Payload = async (clientDoc) => {
  if (!clientDoc) return null;

  const clientObj = clientDoc.toObject ? clientDoc.toObject() : clientDoc;
  const clientId = clientObj._id;
  const services = Array.isArray(clientObj.services) ? clientObj.services : [];

  const [projects, documents, callLogs] = await Promise.all([
    Project.find({ client: clientId })
      .populate('assignedTeam', 'name email role')
      .sort({ createdAt: -1 }),
    Document.find({ clientId })
      .select('-pdfData')
      .sort({ createdAt: -1 }),
    CallLog.find({ clientId })
      .populate('loggedBy', 'name email role')
      .sort({ createdAt: -1 })
      .limit(25),
  ]);

  // Match tasks linked directly via project ref OR mentioning the client company name
  const projectIds = projects.map((p) => p._id);
  const orClauses = [];
  if (projectIds.length > 0) {
    orClauses.push({ project: { $in: projectIds } });
  }
  const cleanCompany = (clientObj.companyName || '').trim();
  if (cleanCompany.length >= 2) {
    const companyRegex = new RegExp(escapeRegex(cleanCompany), 'i');
    orClauses.push({ title: companyRegex }, { description: companyRegex });
  }

  let tasks = [];
  if (orClauses.length > 0) {
    tasks = await Task.find({ $or: orClauses })
      .populate('assignedTo', 'name email role')
      .populate('project', 'projectName stage projectType')
      .sort({ createdAt: -1 });
  }

  // Financials: prefer contracted services totals; if none exist, fall back to tracked project budgets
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

  const totalAgreed = services.length > 0 ? serviceTotals.agreed : projectTotals.agreed;
  const totalPaid = services.length > 0 ? serviceTotals.paid : projectTotals.paid;
  const totalPending = Math.max(0, totalAgreed - totalPaid);
  const paymentPercent =
    totalAgreed > 0 ? Math.min(100, Math.round((totalPaid / totalAgreed) * 100)) : 0;

  // Task progress
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(
    (t) => String(t.status || '').toLowerCase() === 'completed'
  ).length;
  const workProgressPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Unique assigned team members across services & projects
  const memberMap = new Map();
  const addMember = (member) => {
    if (!member || typeof member !== 'object' || !member._id) return;
    const key = String(member._id);
    if (!memberMap.has(key)) {
      memberMap.set(key, {
        _id: member._id,
        name: member.name || 'Team Member',
        email: member.email || '',
        role: member.role || 'intern',
      });
    }
  };

  services.forEach((s) => addMember(s.personInCharge));
  projects.forEach((p) => {
    (p.assignedTeam || []).forEach(addMember);
  });

  return {
    client: {
      _id: clientObj._id,
      companyName: clientObj.companyName,
      contactPerson: clientObj.contactPerson,
      email: clientObj.email,
      phone: clientObj.phone,
      gstId: clientObj.gstId || 'N/A',
      address: clientObj.address || '',
      division: clientObj.division || 'JM Creations',
      category: clientObj.category || 'Other',
      priority: clientObj.priority || 'Medium',
      status: clientObj.status || 'Active',
      cancellationReason: clientObj.cancellationReason || '',
      cancelledAt: clientObj.cancelledAt || null,
      createdAt: clientObj.createdAt,
    },
    services,
    projects,
    tasks,
    documents,
    callLogs,
    summary: {
      totalAgreed,
      totalPaid,
      totalPending,
      paymentPercent,
      totalTasks,
      completedTasks,
      workProgressPercent,
      serviceCount: services.length,
      projectCount: projects.length,
    },
    assignedMembers: Array.from(memberMap.values()),
  };
};

module.exports = { buildClient360Payload };
