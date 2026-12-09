const Leave = require('../models/Leave');
require('../models/User');

// @desc    Submit a leave application
// @route   POST /api/leaves
// @access  Private
exports.createLeave = async (req, res) => {
  try {
    const { fromDate, toDate, reason } = req.body;

    if (!fromDate || !toDate || !reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'From date, To date, and Reason are required',
      });
    }

    if (new Date(toDate) < new Date(fromDate)) {
      return res.status(400).json({
        success: false,
        message: 'End date cannot be before start date',
      });
    }

    const leave = await Leave.create({
      user: req.user.id,
      fromDate,
      toDate,
      reason: reason.trim(),
      status: 'Pending',
    });

    const populated = await Leave.findById(leave._id).populate(
      'user',
      'name email role'
    );

    res.status(201).json({
      success: true,
      data: populated || leave,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get leave requests (Directors get all, others get own)
// @route   GET /api/leaves
// @access  Private
exports.getLeaves = async (req, res) => {
  try {
    const filter = req.user.role === 'director' ? {} : { user: req.user.id };

    const leaves = await Leave.find(filter)
      .populate('user', 'name email role')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: leaves.length,
      data: leaves,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Approve or reject a leave request
// @route   PUT /api/leaves/:id/status
// @access  Private (Director Only)
exports.updateLeaveStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value',
      });
    }

    const leave = await Leave.findByIdAndUpdate(
      req.params.id,
      { status, reviewedBy: req.user.id },
      { new: true, runValidators: true }
    )
      .populate('user', 'name email role')
      .populate('reviewedBy', 'name email');

    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    res.status(200).json({
      success: true,
      data: leave,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a leave request (only when explicitly requested)
// @route   DELETE /api/leaves/:id
// @access  Private
exports.deleteLeave = async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (req.user.role !== 'director' && String(leave.user) !== String(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this leave request' });
    }

    await Leave.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Leave request deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
