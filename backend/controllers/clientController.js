const Client = require('../models/Client');
const Document = require('../models/Document');
const CallLog = require('../models/CallLog');
const Notification = require('../models/Notification');

// @desc    Create a new client
// @route   POST /api/clients
// @access  Private (Director Only)
exports.createClient = async (req, res) => {
  try {
    // Add the Director's ID to the client record automatically
    req.body.createdBy = req.user.id;

    const client = await Client.create(req.body);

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
      data: populatedClient || client,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Get all clients
// @route   GET /api/clients
// @access  Private (Director Only)
exports.getClients = async (req, res) => {
  try {
    // Fetch all clients, and populate the 'personInCharge' field with their name and email
    const clients = await Client.find().populate('services.personInCharge', 'name email');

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
