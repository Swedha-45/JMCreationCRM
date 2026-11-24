const Ticket = require('../models/Ticket');
require('../models/User'); // Ensure User model is registered for population

// @desc    Create a new support ticket
// @route   POST /api/tickets
// @access  Private (Intern & Director)
exports.createTicket = async (req, res) => {
  try {
    const { title, description, issuePage, issueType, screenshot, assignedTo } = req.body;

    if (!title || !description) {
      return res.status(400).json({
        success: false,
        message: 'Title and description are required',
      });
    }

    // Auto-generate unique ticket number: TKT-XXXX
    let ticketNumber = `TKT-${Math.floor(1000 + Math.random() * 9000)}`;
    let exists = await Ticket.findOne({ ticketNumber });
    while (exists) {
      ticketNumber = `TKT-${Math.floor(1000 + Math.random() * 9000)}`;
      exists = await Ticket.findOne({ ticketNumber });
    }

    const ticket = await Ticket.create({
      ticketNumber,
      title,
      description,
      issuePage: issuePage || 'General',
      issueType: issueType || 'Technical',
      screenshot: screenshot || '',
      raisedBy: req.user.id,
      assignedTo: assignedTo || null,
      status: assignedTo ? 'In Progress' : 'Open',
    });

    const populated = await Ticket.findById(ticket._id)
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role');

    res.status(201).json({
      success: true,
      data: populated || ticket,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Get all support tickets
// @route   GET /api/tickets
// @access  Private
exports.getTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find()
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: tickets.length,
      data: tickets,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Claim an open ticket
// @route   PUT /api/tickets/:id/claim
// @access  Private
exports.claimTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Only allow claiming if currently unassigned or Open
    if (ticket.assignedTo && ticket.assignedTo.toString() !== req.user.id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Ticket is already claimed by another team member',
      });
    }

    ticket.assignedTo = req.user.id;
    ticket.status = 'In Progress';
    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Ticket successfully claimed',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Assign ticket to a specific team member
// @route   PUT /api/tickets/:id/assign
// @access  Private
exports.assignTicket = async (req, res) => {
  try {
    const { assignedTo } = req.body;
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    ticket.assignedTo = assignedTo || null;
    if (assignedTo && ticket.status === 'Open') {
      ticket.status = 'In Progress';
    } else if (!assignedTo && ticket.status === 'In Progress') {
      ticket.status = 'Open';
    }
    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Ticket assignment updated',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Resolve a ticket with a resolution report
// @route   PUT /api/tickets/:id/resolve
// @access  Private
exports.resolveTicket = async (req, res) => {
  try {
    const { resolutionReport } = req.body;
    if (!resolutionReport || !resolutionReport.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A resolution report is required to mark this ticket as resolved',
      });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    ticket.status = 'Resolved';
    ticket.resolutionReport = resolutionReport.trim();
    ticket.resolvedBy = req.user.id;
    // If not already assigned, assign to the resolver
    if (!ticket.assignedTo) {
      ticket.assignedTo = req.user.id;
    }
    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: 'Ticket marked as resolved',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Update ticket details
// @route   PUT /api/tickets/:id
// @access  Private
exports.updateTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    const allowedFields = ['title', 'description', 'issuePage', 'issueType', 'screenshot', 'status', 'assignedTo'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        ticket[field] = req.body[field];
      }
    });

    await ticket.save();

    const populated = await Ticket.findById(ticket._id)
      .populate('raisedBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('resolvedBy', 'name email role');

    res.status(200).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// @desc    Delete a ticket
// @route   DELETE /api/tickets/:id
// @access  Private (Director only)
exports.deleteTicket = async (req, res) => {
  try {
    if (req.user.role !== 'director') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only Directors can delete tickets',
      });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    await Ticket.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Ticket deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
