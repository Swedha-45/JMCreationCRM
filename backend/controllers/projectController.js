const Project = require('../models/Project');
const Client = require('../models/Client');
require('../models/User');

// @desc    Create a new project
// @route   POST /api/projects
// @access  Private (Director Only)
exports.createProject = async (req, res) => {
  try {
    const {
      projectName,
      client,
      stage,
      assignedTeam,
      budget,
      paidAmount,
      deadline,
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

    const clientDoc = await Client.findById(client);
    if (!clientDoc) {
      return res.status(404).json({
        success: false,
        message: 'Selected client not found',
      });
    }

    const project = await Project.create({
      projectName: projectName.trim(),
      client,
      stage: stage || 'Development',
      assignedTeam: Array.isArray(assignedTeam) ? assignedTeam : [],
      budget: Number(budget) || 0,
      paidAmount: Number(paidAmount) || 0,
      deadline: deadline || undefined,
    });

    const populated = await Project.findById(project._id)
      .populate('client', 'companyName contactPerson email division category priority')
      .populate('assignedTeam', 'name email role');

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

// @desc    Update project lifecycle stage
// @route   PUT /api/projects/:id/stage
// @access  Private (Director Only)
exports.updateProjectStage = async (req, res) => {
  try {
    const { stage } = req.body;
    const allowedStages = ['Development', 'Testing', 'Deployment', 'Completed'];

    if (!stage || !allowedStages.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid stage. Must be Development, Testing, Deployment, or Completed',
      });
    }

    const project = await Project.findByIdAndUpdate(
      req.params.id,
      { stage },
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
