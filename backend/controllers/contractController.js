const Contract = require('../models/Contract');
const Client = require('../models/Client');

// @desc    Get all contracts from MongoDB
// @route   GET /api/contracts
// @access  Private (Director Only)
exports.getContracts = async (req, res) => {
  try {
    const contracts = await Contract.find()
      .populate('clientId', 'companyName contactPerson email division')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: contracts.length,
      data: contracts,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Upload / create a new contract
// @route   POST /api/contracts
// @access  Private (Director Only)
exports.createContract = async (req, res) => {
  try {
    const {
      clientId,
      clientName,
      documentType,
      fileName,
      fileData,
      requiresESignature,
      expiresAt,
    } = req.body;

    let resolvedClientName = (clientName || '').trim();
    let resolvedClientId = null;

    if (clientId) {
      const clientDoc = await Client.findById(clientId);
      if (clientDoc) {
        resolvedClientId = clientDoc._id;
        if (!resolvedClientName) resolvedClientName = clientDoc.companyName;
      }
    }

    if (!resolvedClientName) {
      return res.status(400).json({
        success: false,
        message: 'Client name is required',
      });
    }

    // Generate next unique CTR-XXX number safely
    const count = await Contract.countDocuments();
    let seq = count + 1;
    let contractNumber = `CTR-${String(seq).padStart(3, '0')}`;
    while (await Contract.findOne({ contractNumber })) {
      seq += 1;
      contractNumber = `CTR-${String(seq).padStart(3, '0')}`;
    }

    const reqESign = requiresESignature !== undefined ? Boolean(requiresESignature) : true;

    const contract = await Contract.create({
      contractNumber,
      clientName: resolvedClientName,
      clientId: resolvedClientId,
      documentType: documentType || 'NDA',
      status: reqESign ? 'Pending Sign' : 'Draft',
      fileName:
        (fileName || '').trim() ||
        `${resolvedClientName.replace(/\s+/g, '_')}_${documentType || 'NDA'}.pdf`,
      fileData: fileData || '',
      requiresESignature: reqESign,
      lockedInVault: false,
      expiresAt: expiresAt || null,
      createdBy: req.user.id,
    });

    const populated = await Contract.findById(contract._id)
      .populate('clientId', 'companyName contactPerson email division')
      .populate('createdBy', 'name email');

    res.status(201).json({
      success: true,
      data: populated || contract,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Sign a contract and lock it in the vault
// @route   PUT /api/contracts/:id/sign
// @access  Private (Director Only)
exports.signContract = async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) {
      return res.status(404).json({ success: false, message: 'Contract not found' });
    }

    const signedBy = (req.body.signedBy || contract.clientName || 'Authorized Signatory').trim();

    contract.status = 'Signed';
    contract.lockedInVault = true;
    contract.signedBy = signedBy;
    contract.signedAt = new Date();
    await contract.save();

    const populated = await Contract.findById(contract._id)
      .populate('clientId', 'companyName contactPerson email division')
      .populate('createdBy', 'name email');

    res.status(200).json({
      success: true,
      data: populated || contract,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a contract (only when explicitly requested by user)
// @route   DELETE /api/contracts/:id
// @access  Private (Director Only)
exports.deleteContract = async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) {
      return res.status(404).json({ success: false, message: 'Contract not found' });
    }

    await Contract.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Contract deleted successfully',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
