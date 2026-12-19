const Project = require('../models/Project');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
require('../models/User');

const ALLOWED_STAGES = ['Planning', 'Development', 'Testing', 'Deployment', 'Completed', 'Cancelled'];

// Helper to notify users cleanly without crashing main operation
const sendProjectNotifications = async (userIds, title, message) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return;
  try {
    const uniqueIds = [...new Set(userIds.map((u) => String(u?._id || u)).filter(Boolean))];
    if (uniqueIds.length === 0) return;
    const docs = uniqueIds.map((userId) => ({
      user: userId,
      title,
      message,
      type: 'project',
      isRead: false,
    }));
    await Notification.insertMany(docs);
  } catch (err) {
    console.error('Failed to send project notifications:', err.message);
  }
};

// @desc    Create a new project
// @route   POST /api/projects
// @access  Private (Director Only)
exports.createProject = async (req, res) => {
  try {
    const {
      projectName,
      projectType,
      client,
      stage,
      assignedTeam,
      budget,
      paidAmount,
      deadline,
      autoCreated,
      cancellationReason,
      cancelledBy,
    } = req.body;

    if (!projectName || !projectName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Project name is required',
      });
    }

    if (!client) {
      return res.status(400).json({
        success: false,
        message: 'Client selection is required',
      });
    }

    const chosenStage = stage || 'Development';
    if (!ALLOWED_STAGES.includes(chosenStage)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lifecycle stage',
      });
    }

    if (chosenStage === 'Cancelled' && (!cancellationReason || !cancellationReason.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation reason is required when cancelling a project',
      });
    }

    const clientDoc = await Client.findById(client);
    if (!clientDoc) {
      return res.status(404).json({
        success: false,
        message: 'Selected client not found',
      });
    }

    const project = await Project.create({
      projectName: projectName.trim(),
      projectType: projectType || 'Other',
      client,
      stage: chosenStage,
      assignedTeam: Array.isArray(assignedTeam) ? assignedTeam : [],
      budget: Number(budget) || 0,
      paidAmount: Number(paidAmount) || 0,
      deadline: deadline || undefined,
      autoCreated: Boolean(autoCreated),
      cancellationReason: chosenStage === 'Cancelled' ? cancellationReason.trim() : '',
      cancelledAt: chosenStage === 'Cancelled' ? new Date() : null,
      cancelledBy: chosenStage === 'Cancelled' ? cancelledBy || 'Director' : '',
    });

    const populated = await Project.findById(project._id)
      .populate('client', 'companyName contactPerson email division category priority')
      .populate('assignedTeam', 'name email role');

    await sendProjectNotifications(
      project.assignedTeam,
      `New Project Assigned: ${project.projectName}`,
      `You have been assigned to "${project.projectName}" for ${clientDoc.companyName} (Stage: ${project.stage}).`
    );

    res.status(201).json({
      success: true,
      data: populated || project,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get all projects (populated with Client and assignedTeam)
// @route   GET /api/projects
// @access  Private
exports.getProjects = async (req, res) => {
  try {
    const projects = await Project.find()
      .populate('client', 'companyName contactPerson email division category priority')
      .populate('assignedTeam', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update full project details (name, client, team reassignment, financials, deadline, stage, cancellation)
// @route   PUT /api/projects/:id
// @access  Private (Director Only)
exports.updateProject = async (req, res) => {
  try {
    const existing = await Project.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const {
      projectName,
      projectType,
      client,
      stage,
      assignedTeam,
      budget,
      paidAmount,
      deadline,
      cancellationReason,
      cancelledBy,
    } = req.body;

    if (stage !== undefined) {
      if (!ALLOWED_STAGES.includes(stage)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid stage. Must be Planning, Development, Testing, Deployment, Completed, or Cancelled',
        });
      }
      if (stage === 'Cancelled') {
        const reason = cancellationReason !== undefined ? cancellationReason : existing.cancellationReason;
        if (!reason || !String(reason).trim()) {
          return res.status(400).json({
            success: false,
            message: 'Cancellation reason is required when cancelling a project',
          });
        }
        existing.cancellationReason = String(reason).trim();
        existing.cancelledAt = existing.cancelledAt || new Date();
        existing.cancelledBy = cancelledBy || existing.cancelledBy || 'Director';
      } else if (existing.stage === 'Cancelled' && stage !== 'Cancelled') {
        // Reactivating project preserves or clears cancelledAt while allowing restart
        existing.cancelledAt = null;
      }
      existing.stage = stage;
    } else if (cancellationReason !== undefined) {
      existing.cancellationReason = String(cancellationReason).trim();
    }

    if (projectName !== undefined && projectName.trim()) {
      existing.projectName = projectName.trim();
    }
    if (projectType !== undefined && projectType) {
      existing.projectType = projectType;
    }
    if (client !== undefined && client) {
      existing.client = client;
    }
    if (budget !== undefined) {
      existing.budget = Number(budget) || 0;
    }
    if (paidAmount !== undefined) {
      existing.paidAmount = Number(paidAmount) || 0;
    }
    if (deadline !== undefined) {
      existing.deadline = deadline || null;
    }

    const prevTeamIds = new Set((existing.assignedTeam || []).map((id) => String(id)));
    let newlyAddedIds = [];
    if (Array.isArray(assignedTeam)) {
      existing.assignedTeam = assignedTeam;
      newlyAddedIds = assignedTeam
        .map((id) => String(id))
        .filter((id) => !prevTeamIds.has(id));
    }

    await existing.save();

    const populated = await Project.findById(existing._id)
      .populate('client', 'companyName contactPerson email division category priority')
      .populate('assignedTeam', 'name email role');

    // Notify newly reassigned team members
    if (newlyAddedIds.length > 0) {
      await sendProjectNotifications(
        newlyAddedIds,
        `Project Reassigned to You: ${existing.projectName}`,
        `You have been assigned to "${existing.projectName}" for ${populated?.client?.companyName || 'Client'} (Stage: ${existing.stage}).`
      );
    }

    res.status(200).json({
      success: true,
      data: populated || existing,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update project lifecycle stage (with mandatory reason if Cancelled)
// @route   PUT /api/projects/:id/stage
// @access  Private (Director Only)
exports.updateProjectStage = async (req, res) => {
  try {
    const { stage, cancellationReason, cancelledBy } = req.body;

    if (!stage || !ALLOWED_STAGES.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid stage. Must be Planning, Development, Testing, Deployment, Completed, or Cancelled',
      });
    }

    if (stage === 'Cancelled' && (!cancellationReason || !String(cancellationReason).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation reason is required when cancelling a project',
      });
    }

    const updateFields = { stage };
    if (stage === 'Cancelled') {
      updateFields.cancellationReason = String(cancellationReason).trim();
      updateFields.cancelledAt = new Date();
      updateFields.cancelledBy = cancelledBy || 'Director';
    } else {
      updateFields.cancelledAt = null;
    }

    const project = await Project.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true, runValidators: true }
    )
      .populate('client', 'companyName contactPerson email division category priority')
      .populate('assignedTeam', 'name email role');

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    // Notify assigned team when lifecycle stage changes or project is cancelled
    if (Array.isArray(project.assignedTeam) && project.assignedTeam.length > 0) {
      const notifTitle =
        stage === 'Cancelled'
          ? `Project Cancelled: ${project.projectName}`
          : `Project Stage Updated: ${project.projectName}`;
      const notifMessage =
        stage === 'Cancelled'
          ? `"${project.projectName}" was cancelled (${project.cancelledBy || 'Director'}). Reason: ${project.cancellationReason}`
          : `"${project.projectName}" moved to ${project.stage} stage.`;

      await sendProjectNotifications(project.assignedTeam, notifTitle, notifMessage);
    }

    res.status(200).json({
      success: true,
      data: project,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
