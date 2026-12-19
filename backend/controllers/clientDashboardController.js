const Client = require('../models/Client');
const { buildClient360Payload } = require('../utils/client360Helper');

/**
 * @desc    Get dashboard data (including full Client 360° metrics) for Client or Director
 * @route   GET /api/client-dashboard
 * @access  Private (Client / Director)
 */
exports.getClientDashboardData = async (req, res) => {
  try {
    const isDirector = req.user.role === 'director';
    const userEmail = req.user.email;
    let client = null;
    let allClients = [];

    if (isDirector) {
      allClients = await Client.find({ status: { $ne: 'Cancelled' } }).select(
        'companyName contactPerson email _id'
      );

      if (req.query.clientId) {
        client = await Client.findById(req.query.clientId).populate(
          'services.personInCharge',
          'name email role'
        );
      } else if (allClients.length > 0) {
        client = await Client.findById(allClients[0]._id).populate(
          'services.personInCharge',
          'name email role'
        );
      }
    } else {
      if (!userEmail) {
        return res.status(400).json({ success: false, message: 'User email not found in token' });
      }

      client = await Client.findOne({
        email: { $regex: new RegExp(`^${userEmail.trim()}$`, 'i') },
      }).populate('services.personInCharge', 'name email role');
    }

    if (!client) {
      return res.status(200).json({
        success: true,
        isDirector,
        clientsList: allClients,
        client: {
          companyName: isDirector ? 'No Clients Available' : (req.user.name || 'Valued Client'),
          contactPerson: isDirector ? 'N/A' : (req.user.name || 'Client'),
          email: userEmail,
          phone: 'N/A',
          address: 'N/A',
          gstId: 'N/A',
          division: 'JM Creations',
          category: 'Other',
          priority: 'Medium',
          status: 'Active',
        },
        services: [],
        projects: [],
        tasks: [],
        callLogs: [],
        assignedMembers: [],
        financials: {
          totalAgreed: 0,
          totalPaid: 0,
          totalPending: 0,
          paymentPercent: 0,
          serviceCount: 0,
        },
        summary: {
          totalAgreed: 0,
          totalPaid: 0,
          totalPending: 0,
          paymentPercent: 0,
          totalTasks: 0,
          completedTasks: 0,
          workProgressPercent: 0,
          serviceCount: 0,
          projectCount: 0,
        },
        invoices: [],
        documents: [],
        message: isDirector
          ? 'No clients have been created in the CRM yet.'
          : 'No client profile currently linked to this email address.',
      });
    }

    const payload360 = await buildClient360Payload(client);

    res.status(200).json({
      success: true,
      isDirector,
      clientsList: allClients,
      client: payload360.client,
      services: payload360.services,
      projects: payload360.projects,
      tasks: payload360.tasks,
      callLogs: payload360.callLogs,
      assignedMembers: payload360.assignedMembers,
      summary: payload360.summary,
      financials: {
        totalAgreed: payload360.summary.totalAgreed,
        totalPaid: payload360.summary.totalPaid,
        totalPending: payload360.summary.totalPending,
        paymentPercent: payload360.summary.paymentPercent,
        serviceCount: payload360.services.length,
      },
      invoices: payload360.documents,
      documents: payload360.documents,
    });
  } catch (error) {
    console.error('Error fetching client dashboard data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
