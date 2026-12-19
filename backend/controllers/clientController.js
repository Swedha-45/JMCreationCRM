const Client = require('../models/Client');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Document = require('../models/Document');
const CallLog = require('../models/CallLog');
const Notification = require('../models/Notification');
const { buildClient360Payload } = require('../utils/client360Helper');

const VALID_PROJECT_TYPES = [
  'Web Development',
  'Event Management',
  'Photography',
  'Videography',
  'Video Editing',
  'Photoshop / Graphic Design',
  'Stage & Lighting',
  'Other',
];

const STARTER_TASK_TEMPLATES = [
  {
    title: 'Planning & Kickoff',
    description: 'Initial client brief review, requirement gathering, and kickoff schedule.',
    priority: 'high',
  },
  {
    title: 'Production / Execution',
    description: 'Core delivery execution across assigned agency workflow and milestones.',
    priority: 'medium',
  },
  {
    title: 'Review & Delivery',
    description: 'Internal QA check, client sign-off, and final asset/project handover.',
    priority: 'medium',
  },
];

// Helper to auto-create a linked Project and 3 starter Tasks for a client
const createAutoProjectWithTasks = async ({
  clientDoc,
  projectType,
  assignedTeam,
  budget,
  paidAmount,
  deadline,
  createdByUserId,
}) => {
  const cleanProjectType = VALID_PROJECT_TYPES.includes(projectType)
    ? projectType
    : VALID_PROJECT_TYPES.includes(clientDoc.category)
    ? clientDoc.category
    : 'Other';

  const projectName = `${clientDoc.companyName} - ${projectType || 'General Project'}`;
  const teamIds = [
    ...new Set(
      (Array.isArray(assignedTeam) ? assignedTeam : [])
        .map((id) => String(id?._id || id || '').trim())
        .filter((id) => /^[0-9a-fA-F]{24}$/.test(id))
    ),
  ];

  const project = await Project.create({
    projectName,
    projectType: cleanProjectType,
    client: clientDoc._id,
    assignedTeam: teamIds,
    stage: 'Development',
    budget: Number(budget) || 0,
    paidAmount: Number(paidAmount) || 0,
    deadline: deadline || undefined,
    autoCreated: true,
  });

  // Create 3 starter tasks linked to this project
  let starterTasks = [];
  try {
    const fallbackAssignee = createdByUserId;
    const taskDocs = STARTER_TASK_TEMPLATES.map((tpl, idx) => ({
      title: `${tpl.title} (${clientDoc.companyName})`,
      description: `${tpl.description} Project: ${projectName}.`,
      status: 'todo',
      priority: tpl.priority,
      dueDate: deadline || undefined,
      assignedTo: teamIds.length > 0 ? teamIds[idx % teamIds.length] : fallbackAssignee,
      assignedBy: createdByUserId,
      project: project._id,
    }));
    starterTasks = await Task.insertMany(taskDocs);
  } catch (taskErr) {
    console.error('Failed to auto-create starter project tasks:', taskErr.message);
  }

  // Notify assigned team members
  if (teamIds.length > 0) {
    try {
      const notifications = teamIds.map((userId) => ({
        user: userId,
        title: `New Project Assigned: ${projectName}`,
        message: `You were assigned to "${projectName}" (${cleanProjectType}) with starter tasks ready.`,
        type: 'project',
        isRead: false,
      }));
      await Notification.insertMany(notifications);
    } catch (notifErr) {
      console.error('Failed to notify project team members:', notifErr.message);
    }
  }

  const populatedProject = await Project.findById(project._id)
    .populate('client', 'companyName contactPerson email division category priority status')
    .populate('assignedTeam', 'name email role');

  return {
    project: populatedProject || project,
    starterTasks,
  };
};

// @desc    Create a new client (and automatically create linked Project + starter Tasks)
// @route   POST /api/clients
// @access  Private (Director Only)
exports.createClient = async (req, res) => {
  try {
    const {
      projectType,
      assignedTeam,
      budget,
      deadline,
      ...clientFields
    } = req.body;

    // Add the Director's ID to the client record automatically
    clientFields.createdBy = req.user.id;

    const client = await Client.create(clientFields);

    // Auto-create linked Project + 3 starter Tasks
    const fallbackService = Array.isArray(client.services) && client.services[0];
    const effectiveTeam =
      Array.isArray(assignedTeam) && assignedTeam.length > 0
        ? assignedTeam
        : fallbackService?.personInCharge
        ? [fallbackService.personInCharge]
        : [];
    const effectiveBudget =
      budget !== undefined && budget !== '' ? Number(budget) : Number(fallbackService?.agreedPrice) || 0;
    const effectivePaid = Number(fallbackService?.paidAmount) || 0;
    const effectiveDeadline = deadline || fallbackService?.deadline;

    let autoProject = null;
    let starterTasks = [];
    try {
      const result = await createAutoProjectWithTasks({
        clientDoc: client,
        projectType,
        assignedTeam: effectiveTeam,
        budget: effectiveBudget,
        paidAmount: effectivePaid,
        deadline: effectiveDeadline,
        createdByUserId: req.user.id,
      });
      autoProject = result.project;
      starterTasks = result.starterTasks;
    } catch (projErr) {
      console.error('Failed to auto-create linked project:', projErr.message);
    }

    // Notify any personInCharge assigned in initial services
    if (Array.isArray(client.services) && client.services.length > 0) {
      try {
        const notifs = client.services
          .filter((s) => s.personInCharge)
          .map((s) => ({
            user: s.personInCharge,
            title: `New Project Service Assigned: ${s.serviceName}`,
            message: `You were assigned to "${s.serviceName}" for ${client.companyName}.`,
            type: 'project',
            isRead: false,
          }));
        if (notifs.length > 0) await Notification.insertMany(notifs);
      } catch (notifErr) {
        console.error('Failed to notify service assignees:', notifErr.message);
      }
    }

    // Populate personInCharge for any initial services
    const populatedClient = await Client.findById(client._id).populate(
      'services.personInCharge',
      'name email'
    );

    res.status(201).json({
      success: true,
      message: 'Client created and project assigned automatically!',
      data: populatedClient || client,
      project: autoProject,
      starterTasks,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Get clients (defaults to Active clients; supports ?status=all or ?status=Cancelled)
// @route   GET /api/clients
// @access  Private (Director Only)
exports.getClients = async (req, res) => {
  try {
    const statusParam = req.query.status;
    let filter = {};

    if (statusParam === 'all') {
      filter = {};
    } else if (statusParam === 'Cancelled' || statusParam === 'cancelled') {
      filter = { status: 'Cancelled' };
    } else {
      // Default to Active clients (including older records where status is not yet set)
      filter = { status: { $ne: 'Cancelled' } };
    }

    const clients = await Client.find(filter).populate('services.personInCharge', 'name email');

    res.status(200).json({
      success: true,
      count: clients.length,
      data: clients,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update an existing client's details (including division, category, priority)
// @route   PUT /api/clients/:id
// @access  Private (Director Only)
exports.updateClient = async (req, res) => {
  try {
    const allowedFields = [
      'companyName',
      'contactPerson',
      'email',
      'phone',
      'gstId',
      'address',
      'division',
      'category',
      'priority',
      'orderStatus',
      'cancellationReason',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.orderStatus === 'Cancelled') {
      if (!updates.cancellationReason || !String(updates.cancellationReason).trim()) {
        return res.status(400).json({
          success: false,
          message: 'Cancellation reason is required when a client cancels an order.',
        });
      }
      updates.cancelledAt = new Date();
    } else if (updates.orderStatus && updates.orderStatus !== 'Cancelled') {
      updates.cancelledAt = null;
    }

    const updatedClient = await Client.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).populate('services.personInCharge', 'name email');

    if (!updatedClient) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    res.status(200).json({
      success: true,
      data: updatedClient,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Add a service to an existing client
// @route   PUT /api/clients/:id/service
// @access  Private (Director Only)
exports.addService = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // Push the new service into the services array
    client.services.push(req.body);
    await client.save();

    // Notify personInCharge if assigned to the new service
    if (req.body.personInCharge) {
      try {
        await Notification.create({
          user: req.body.personInCharge,
          title: `New Project Service Assigned: ${req.body.serviceName}`,
          message: `You were assigned to "${req.body.serviceName}" for ${client.companyName}.`,
          type: 'project',
          isRead: false,
        });
      } catch (notifErr) {
        console.error('Failed to notify service assignee:', notifErr.message);
      }
    }

    // Populate personInCharge so response contains full intern details
    const populatedClient = await Client.findById(client._id).populate(
      'services.personInCharge',
      'name email'
    );

    res.status(200).json({
      success: true,
      data: populatedClient || client,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update, reassign, or cancel a client service/order (stores cancellation reason for future use)
// @route   PUT /api/clients/:id/service/:serviceId
// @access  Private (Director Only)
exports.updateService = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const service = client.services.id(req.params.serviceId);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service order not found' });
    }

    const { status, personInCharge, cancellationReason, cancelledBy, serviceName, agreedPrice, paidAmount, deadline } = req.body;

    if (status === 'Cancelled') {
      const reason = cancellationReason !== undefined ? cancellationReason : service.cancellationReason;
      if (!reason || !String(reason).trim()) {
        return res.status(400).json({
          success: false,
          message: 'Cancellation reason must be noted when a client cancels the order.',
        });
      }
      service.status = 'Cancelled';
      service.cancellationReason = String(reason).trim();
      service.cancelledAt = new Date();
      service.cancelledBy = cancelledBy || 'Client';
    } else if (status) {
      service.status = status;
      if (status !== 'Cancelled') {
        service.cancelledAt = null;
      }
    }

    if (serviceName !== undefined && serviceName.trim()) service.serviceName = serviceName.trim();
    if (agreedPrice !== undefined) service.agreedPrice = Number(agreedPrice) || 0;
    if (paidAmount !== undefined) service.paidAmount = Number(paidAmount) || 0;
    if (deadline !== undefined) service.deadline = deadline || null;

    const prevAssignee = service.personInCharge ? String(service.personInCharge) : null;
    if (personInCharge !== undefined) {
      service.personInCharge = personInCharge || null;
    }

    await client.save();

    // Notify reassigned personInCharge or notify on cancellation
    try {
      if (personInCharge && String(personInCharge) !== prevAssignee) {
        await Notification.create({
          user: personInCharge,
          title: `Project Service Reassigned: ${service.serviceName}`,
          message: `You were assigned to "${service.serviceName}" for ${client.companyName}.`,
          type: 'project',
          isRead: false,
        });
      } else if (status === 'Cancelled' && service.personInCharge) {
        await Notification.create({
          user: service.personInCharge,
          title: `Client Order Cancelled: ${service.serviceName}`,
          message: `${client.companyName} cancelled "${service.serviceName}". Reason: ${service.cancellationReason}`,
          type: 'project',
          isRead: false,
        });
      }
    } catch (notifErr) {
      console.error('Failed to notify service update:', notifErr.message);
    }

    const populatedClient = await Client.findById(client._id).populate(
      'services.personInCharge',
      'name email'
    );

    res.status(200).json({
      success: true,
      data: populatedClient || client,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Freeze / Soft-delete a client with a cancellation reason
// @route   PUT /api/clients/:id/freeze
// @access  Private (Director Only)
exports.freezeClient = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation reason is required to freeze a client.',
      });
    }

    const client = await Client.findByIdAndUpdate(
      req.params.id,
      {
        status: 'Cancelled',
        cancellationReason: String(reason).trim(),
        cancelledAt: Date.now(),
      },
      { new: true, runValidators: true }
    ).populate('services.personInCharge', 'name email');

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Client frozen successfully.',
      data: client,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Unfreeze / Restore a cancelled client back to Active
// @route   PUT /api/clients/:id/unfreeze
// @access  Private (Director Only)
exports.unfreezeClient = async (req, res) => {
  try {
    const client = await Client.findByIdAndUpdate(
      req.params.id,
      {
        status: 'Active',
        cancellationReason: '',
        cancelledAt: null,
      },
      { new: true, runValidators: true }
    ).populate('services.personInCharge', 'name email');

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Client restored to Active successfully.',
      data: client,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get full 360° dashboard data for a client (Director or owning Client)
// @route   GET /api/clients/:id/360
// @access  Private (Director or Client owning record)
exports.getClient360 = async (req, res) => {
  try {
    const clientDoc = await Client.findById(req.params.id).populate(
      'services.personInCharge',
      'name email role'
    );

    if (!clientDoc) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // Security check: Client role can only view their own linked client record
    if (req.user.role !== 'director') {
      const userEmail = String(req.user.email || '').trim().toLowerCase();
      const clientEmail = String(clientDoc.email || '').trim().toLowerCase();
      if (req.user.role !== 'client' || !userEmail || userEmail !== clientEmail) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view this client 360 dashboard.',
        });
      }
    }

    const payload = await buildClient360Payload(clientDoc);

    res.status(200).json({
      success: true,
      data: payload,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Confirm & Assign a Project + starter Tasks for an existing client (if none exists)
// @route   POST /api/clients/:id/confirm-project
// @access  Private (Director Only)
exports.confirmProject = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const existingProject = await Project.findOne({ client: client._id })
      .populate('client', 'companyName contactPerson email division category priority status')
      .populate('assignedTeam', 'name email role');

    if (existingProject) {
      return res.status(200).json({
        success: true,
        alreadyExists: true,
        message: 'A project is already linked to this client.',
        data: existingProject,
      });
    }

    const { projectType, assignedTeam, budget, deadline } = req.body;
    const { project, starterTasks } = await createAutoProjectWithTasks({
      clientDoc: client,
      projectType,
      assignedTeam,
      budget,
      paidAmount: 0,
      deadline,
      createdByUserId: req.user.id,
    });

    res.status(201).json({
      success: true,
      alreadyExists: false,
      message: 'Project and starter tasks created and assigned automatically!',
      data: project,
      starterTasks,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a client and all associated data (Documents, Call Logs)
// @route   DELETE /api/clients/:id
// @access  Private (Director Only)
exports.deleteClient = async (req, res) => {
  try {
    const client = await Client.findById(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // CRITICAL: Delete all associated data (Documents, Call Logs) before deleting the client
    await Promise.all([
      Document.deleteMany({ clientId: req.params.id }),
      CallLog.deleteMany({ clientId: req.params.id }),
    ]);

    // Delete the client
    await Client.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Client and all associated data deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
