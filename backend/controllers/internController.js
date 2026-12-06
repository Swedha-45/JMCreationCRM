const InternLog = require('../models/InternLog');
require('../models/User');

// @desc    Create a new intern log entry
// @route   POST /api/interns/log
// @access  Private (Intern / Director)
exports.createLog = async (req, res) => {
  try {
    const { type, content } = req.body;

    if (!type || !content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Both log type and content are required',
      });
    }

    const allowedTypes = ['Daily Log', 'Win', 'Blocker'];
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid log type. Must be Daily Log, Win, or Blocker',
      });
    }

    const log = await InternLog.create({
      intern: req.user.id,
      type,
      content: content.trim(),
    });

    const populatedLog = await InternLog.findById(log._id).populate(
      'intern',
      'name email role'
    );

    res.status(201).json({
      success: true,
      data: populatedLog || log,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get all logs for a specific intern
// @route   GET /api/interns/logs/:internId
// @access  Private (Director, Intern - own logs only)
exports.getLogs = async (req, res) => {
  try {
    const { internId } = req.params;

    // If an intern requests logs, enforce that they can only fetch their own logs
    if (
      req.user.role === 'intern' &&
      String(internId) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view another intern\'s logbook',
      });
    }

    const logs = await InternLog.find({ intern: internId })
      .populate('intern', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: logs.length,
      data: logs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Add or update director feedback on an intern log
// @route   PUT /api/interns/log/:logId
// @access  Private (Director Only)
exports.addFeedback = async (req, res) => {
  try {
    const { logId } = req.params;
    const { feedback } = req.body;

    if (!feedback || !feedback.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Feedback text cannot be empty',
      });
    }

    const log = await InternLog.findById(logId);
    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'Intern log not found',
      });
    }

    log.feedback = feedback.trim();
    await log.save();

    const updatedLog = await InternLog.findById(log._id).populate(
      'intern',
      'name email role'
    );

    res.status(200).json({
      success: true,
      data: updatedLog || log,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
