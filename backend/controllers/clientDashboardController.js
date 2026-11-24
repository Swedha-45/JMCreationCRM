const Client = require('../models/Client');
const Document = require('../models/Document');

/**
 * @desc    Get dashboard data for the Client (or for Director tracking a client's project)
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
      // 1. Director can view any client's portal. Retrieve all clients for dropdown selector.
      allClients = await Client.find().select('companyName contactPerson email _id');

      if (req.query.clientId) {
        client = await Client.findById(req.query.clientId).populate('services.personInCharge', 'name email');
      } else if (allClients.length > 0) {
        // Default to the first client in the database
        client = await Client.findById(allClients[0]._id).populate('services.personInCharge', 'name email');
      }
    } else {
      // 2. Strict isolation for Clients: find strictly by logged-in user's email
      if (!userEmail) {
        return res.status(400).json({ success: false, message: 'User email not found in token' });
      }

      client = await Client.findOne({
        email: { $regex: new RegExp(`^${userEmail.trim()}$`, 'i') },
      }).populate('services.personInCharge', 'name email');
    }

    // If no client profile exists or is linked yet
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
        },
        services: [],
        financials: {
          totalAgreed: 0,
          totalPaid: 0,
          totalPending: 0,
          serviceCount: 0,
        },
        invoices: [],
        message: isDirector
          ? 'No clients have been created in the CRM yet.'
          : 'No client profile currently linked to this email address.',
      });
    }

    // Extract services & calculate financial summary
    const services = Array.isArray(client.services) ? client.services : [];
    const totalAgreed = services.reduce((sum, s) => sum + (Number(s.agreedPrice) || 0), 0);
    const totalPaid = services.reduce((sum, s) => sum + (Number(s.paidAmount) || 0), 0);
    const totalPending = Math.max(0, totalAgreed - totalPaid);

    // Fetch invoices for this client (exclude binary buffer for fast response)
    const invoices = await Document.find({ clientId: client._id })
      .select('-pdfData')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      isDirector,
      clientsList: allClients,
      client: {
        _id: client._id,
        companyName: client.companyName,
        contactPerson: client.contactPerson,
        email: client.email,
        phone: client.phone,
        address: client.address,
        gstId: client.gstId,
      },
      services,
      financials: {
        totalAgreed,
        totalPaid,
        totalPending,
        serviceCount: services.length,
      },
      invoices,
    });
  } catch (error) {
    console.error('Error fetching client dashboard data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
