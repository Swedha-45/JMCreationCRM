const Document = require('../models/Document');
const Payment = require('../models/Payment');
const Client = require('../models/Client');
const Project = require('../models/Project');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { generateInvoicePDF } = require('../utils/generatePDF');
const numberToWords = require('number-to-words');

const ALLOWED_METHODS = ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'];
const WORKFLOW_STATUSES = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Rejected',
  'Sent',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Cancelled',
];

const inferDivision = (doc) => {
  if (doc.division && ['Jina Groups', 'JM Creations'].includes(doc.division)) {
    return doc.division;
  }
  if (doc.clientId?.division && ['Jina Groups', 'JM Creations'].includes(doc.clientId.division)) {
    return doc.clientId.division;
  }
  if (String(doc.templateType || '').toLowerCase().startsWith('jina')) {
    return 'Jina Groups';
  }
  return 'JM Creations';
};

const computeStatus = (doc, totalAmount, paidAmount, balanceDue) => {
  if (
    ['Cancelled', 'Draft', 'Pending Approval', 'Rejected'].includes(doc.status)
  ) {
    return doc.status;
  }
  if (totalAmount > 0 && balanceDue <= 0) return 'Paid';
  if (paidAmount > 0 && balanceDue > 0) return 'Partially Paid';
  if (doc.status === 'Approved' || doc.status === 'Overdue') {
    return doc.status;
  }
  return doc.status || 'Sent';
};

const normalizeDocument = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  const totalAmount = Number(obj.totalAmount) || 0;
  const paidAmount = Number(obj.paidAmount) || 0;
  const computedBalance =
    obj.balanceDue !== undefined && obj.balanceDue !== null
      ? Math.max(0, totalAmount - paidAmount)
      : Math.max(0, totalAmount - paidAmount);
  const division = inferDivision(obj);
  const status = computeStatus(obj, totalAmount, paidAmount, computedBalance);

  return {
    ...obj,
    totalAmount,
    paidAmount,
    balanceDue: computedBalance,
    dueAmount: computedBalance,
    taxableValue: Number(obj.taxableValue ?? totalAmount) || 0,
    cgst: Number(obj.cgst) || 0,
    sgst: Number(obj.sgst) || 0,
    discount: Number(obj.discount) || 0,
    division,
    status,
  };
};

// @desc    Get high-level financial summary, GST totals, division split, and recent activity
// @route   GET /api/accounts/summary
// @access  Private (Director, Accountant)
exports.getAccountsSummary = async (req, res) => {
  try {
    const [rawDocs, recentPayments] = await Promise.all([
      Document.find()
        .select('-pdfData')
        .populate('clientId', 'companyName division gstId email phone')
        .populate('createdBy', 'name email role')
        .populate('approvalRequestedBy', 'name email role')
        .populate('approvedBy', 'name email role')
        .sort({ createdAt: -1 }),
      Payment.find()
        .populate('clientId', 'companyName division gstId')
        .populate('invoiceId', 'invoiceNo templateType totalAmount')
        .populate('recordedBy', 'name email role')
        .sort({ createdAt: -1 })
        .limit(8),
    ]);

    const normalizedDocs = rawDocs.map(normalizeDocument);
    const activeDocs = normalizedDocs.filter((d) => d.status !== 'Cancelled');

    let totalInvoiced = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;
    let totalCGST = 0;
    let totalSGST = 0;

    const divisionStats = {
      'Jina Groups': { invoiced: 0, collected: 0, outstanding: 0, cgst: 0, sgst: 0, count: 0 },
      'JM Creations': { invoiced: 0, collected: 0, outstanding: 0, cgst: 0, sgst: 0, count: 0 },
    };

    activeDocs.forEach((doc) => {
      totalInvoiced += doc.totalAmount;
      totalCollected += doc.paidAmount;
      totalOutstanding += doc.balanceDue;
      totalCGST += doc.cgst;
      totalSGST += doc.sgst;

      const divKey = doc.division === 'Jina Groups' ? 'Jina Groups' : 'JM Creations';
      divisionStats[divKey].invoiced += doc.totalAmount;
      divisionStats[divKey].collected += doc.paidAmount;
      divisionStats[divKey].outstanding += doc.balanceDue;
      divisionStats[divKey].cgst += doc.cgst;
      divisionStats[divKey].sgst += doc.sgst;
      divisionStats[divKey].count += 1;
    });

    res.status(200).json({
      success: true,
      data: {
        totalInvoiced,
        totalCollected,
        totalOutstanding,
        totalCGST,
        totalSGST,
        totalGST: totalCGST + totalSGST,
        invoiceCount: activeDocs.length,
        paidCount: activeDocs.filter((d) => d.status === 'Paid').length,
        divisionSplit: divisionStats,
        recentInvoices: normalizedDocs.slice(0, 8),
        recentPayments,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all invoices with populated client & division/status/search filtering
// @route   GET /api/accounts/invoices
// @access  Private (Director, Accountant)
exports.getInvoices = async (req, res) => {
  try {
    const { status, division, search, clientId } = req.query;

    const filter = {};
    if (clientId) {
      filter.clientId = clientId;
    }

    const rawDocs = await Document.find(filter)
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role')
      .populate('approvalRequestedBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .sort({ createdAt: -1 });

    let invoices = rawDocs.map(normalizeDocument);

    if (status && status !== 'All') {
      invoices = invoices.filter(
        (inv) => String(inv.status || '').toLowerCase() === String(status).toLowerCase()
      );
    }

    if (division && division !== 'All') {
      invoices = invoices.filter(
        (inv) => String(inv.division || '').toLowerCase() === String(division).toLowerCase()
      );
    }

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      invoices = invoices.filter((inv) => {
        const invNo = String(inv.invoiceNo || '').toLowerCase();
        const clientName = String(inv.clientId?.companyName || inv.clientName || '').toLowerCase();
        const gst = String(inv.clientId?.gstId || inv.clientGstin || '').toLowerCase();
        return invNo.includes(q) || clientName.includes(q) || gst.includes(q);
      });
    }

    res.status(200).json({
      success: true,
      count: invoices.length,
      data: invoices,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Generate & save a new invoice linked to Client & Division (reusing existing PDF engine)
// @route   POST /api/accounts/invoices
// @access  Private (Director, Accountant)
exports.createInvoice = async (req, res) => {
  try {
    const { templateType = 'jina_proforma', invoiceData, status: requestedStatus, returnJson } = req.body;

    if (!invoiceData?.clientId) {
      return res.status(400).json({
        success: false,
        message: 'Client ID is required to generate an invoice.',
      });
    }

    const clientDoc = await Client.findById(invoiceData.clientId);
    if (!clientDoc) {
      return res.status(404).json({
        success: false,
        message: 'Selected client not found.',
      });
    }

    let docType = 'invoice';
    if (templateType.includes('quotation')) docType = 'quotation';
    else if (templateType.includes('proforma')) docType = 'proforma';
    else if (templateType.includes('tax')) docType = 'tax_invoice';

    const totalAmount = Number(invoiceData.totalAmount) || 0;
    const paidAmount = Number(invoiceData.paidAmount) || 0;
    const balanceDue = Math.max(0, totalAmount - paidAmount);

    const division =
      invoiceData.division ||
      (templateType.toLowerCase().startsWith('jina') ? 'Jina Groups' : clientDoc.division || 'JM Creations');

    const initialStatus =
      requestedStatus && WORKFLOW_STATUSES.includes(requestedStatus)
        ? requestedStatus
        : 'Draft';

    const pdfPayload = {
      ...invoiceData,
      templateType,
      clientName: invoiceData.clientName || clientDoc.companyName,
      clientAddress: invoiceData.clientAddress || clientDoc.address || '',
      clientGstin: invoiceData.clientGstin || clientDoc.gstId || 'N/A',
      clientMobile: invoiceData.clientMobile || clientDoc.phone || '',
      totalAmount,
      paidAmount,
      due: balanceDue,
      terms: invoiceData.terms ? String(invoiceData.terms).trim() : '',
      isApproved: false,
    };

    try {
      pdfPayload.amountInWords = `${numberToWords.toWords(Math.round(totalAmount))} only`;
    } catch {
      pdfPayload.amountInWords = '';
    }

    // Stream PDF directly unless caller explicitly asks for JSON response
    const streamTarget = returnJson ? null : res;
    const pdfBuffer = await generateInvoicePDF(pdfPayload, docType, streamTarget);

    const savedDoc = await Document.create({
      clientId: clientDoc._id,
      createdBy: req.user.id,
      templateType,
      division,
      status: initialStatus,
      approvalRequestedBy: initialStatus === 'Pending Approval' ? req.user.id : null,
      invoiceNo: invoiceData.invoiceNo,
      date: invoiceData.date,
      items: invoiceData.items || [],
      totalAmount,
      paidAmount,
      dueAmount: balanceDue,
      balanceDue,
      discount: Number(invoiceData.discount) || 0,
      taxableValue: Number(invoiceData.taxableValue ?? totalAmount) || 0,
      cgst: Number(invoiceData.cgst) || 0,
      sgst: Number(invoiceData.sgst) || 0,
      clientName: pdfPayload.clientName,
      clientAddress: pdfPayload.clientAddress,
      clientGstin: pdfPayload.clientGstin,
      clientMobile: pdfPayload.clientMobile,
      terms: pdfPayload.terms,
      pdfData: pdfBuffer,
      pdfContentType: 'application/pdf',
    });

    // If initial paid amount was included at creation, also create an opening Payment entry
    if (paidAmount > 0) {
      try {
        await Payment.create({
          invoiceId: savedDoc._id,
          clientId: clientDoc._id,
          amount: paidAmount,
          method: invoiceData.paymentMethod || 'Bank Transfer',
          referenceNo: invoiceData.referenceNo || 'Opening Paid Amount',
          date: invoiceData.date || new Date().toISOString().split('T')[0],
          recordedBy: req.user.id,
          notes: `Initial payment recorded on invoice ${savedDoc.invoiceNo}`,
        });
      } catch (payErr) {
        console.error('Failed to record opening payment entry:', payErr.message);
      }
    }

    if (returnJson) {
      const safeDoc = normalizeDocument(savedDoc);
      delete safeDoc.pdfData;
      return res.status(201).json({
        success: true,
        message: 'Invoice generated and saved to ledger.',
        data: safeDoc,
      });
    }
  } catch (error) {
    console.error('❌ ACCOUNTS INVOICE ERROR:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
};

// @desc    Record a payment against an invoice, update invoice balance/status, and sync Client services paidAmount
// @route   PUT /api/accounts/invoices/:id/payment
// @access  Private (Director, Accountant)
exports.recordInvoicePayment = async (req, res) => {
  try {
    const { amount, method, referenceNo, date, notes, serviceId } = req.body;
    const numericAmount = Number(amount);

    if (!numericAmount || numericAmount <= 0 || Number.isNaN(numericAmount)) {
      return res.status(400).json({
        success: false,
        message: 'Payment amount must be a positive number.',
      });
    }

    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found.',
      });
    }

    if (invoice.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot record payment on a cancelled invoice.',
      });
    }

    const cleanMethod = ALLOWED_METHODS.includes(method) ? method : 'UPI';
    const paymentDate =
      (date && String(date).trim()) || new Date().toISOString().split('T')[0];

    // 1. Create Payment Ledger Entry
    const payment = await Payment.create({
      invoiceId: invoice._id,
      clientId: invoice.clientId,
      amount: numericAmount,
      method: cleanMethod,
      referenceNo: referenceNo ? String(referenceNo).trim() : '',
      date: paymentDate,
      recordedBy: req.user.id,
      notes: notes ? String(notes).trim() : '',
    });

    // 2. Increment Document.paidAmount & recalculate balanceDue + status
    const currentPaid = Number(invoice.paidAmount) || 0;
    const totalAmount = Number(invoice.totalAmount) || 0;
    const updatedPaid = currentPaid + numericAmount;
    const balanceDue = Math.max(0, totalAmount - updatedPaid);

    invoice.paidAmount = updatedPaid;
    invoice.balanceDue = balanceDue;
    invoice.dueAmount = balanceDue;
    invoice.status = balanceDue <= 0 && totalAmount > 0 ? 'Paid' : 'Partially Paid';
    // Clear cached PDF buffer so next View/Download reflects updated Paid/Due figures
    invoice.pdfData = undefined;
    await invoice.save();

    // 3. Sync linked Client.services[].paidAmount (and linked Project paidAmount) so Client Portal & Analytics stay accurate
    try {
      const client = await Client.findById(invoice.clientId);
      if (client && Array.isArray(client.services) && client.services.length > 0) {
        let remainingToApply = numericAmount;

        if (serviceId) {
          const targetSrv = client.services.id(serviceId);
          if (targetSrv) {
            targetSrv.paidAmount = (Number(targetSrv.paidAmount) || 0) + remainingToApply;
            remainingToApply = 0;
          }
        }

        if (remainingToApply > 0) {
          // Match service mentioned in invoice items first, or distribute across active services with pending balance
          const itemText = (invoice.items || [])
            .map((it) => String(it.description || '').toLowerCase())
            .join(' ');

          const activeServices = client.services.filter((s) => s.status !== 'Cancelled');
          const candidates = activeServices.length > 0 ? activeServices : client.services;

          const matched = candidates.find(
            (s) => s.serviceName && itemText.includes(String(s.serviceName).toLowerCase())
          );

          if (matched) {
            const agreed = Number(matched.agreedPrice) || 0;
            const currentSrvPaid = Number(matched.paidAmount) || 0;
            const room = Math.max(0, agreed - currentSrvPaid);
            if (room >= remainingToApply || candidates.length === 1) {
              matched.paidAmount = currentSrvPaid + remainingToApply;
              remainingToApply = 0;
            } else if (room > 0) {
              matched.paidAmount = currentSrvPaid + room;
              remainingToApply -= room;
            }
          }

          if (remainingToApply > 0) {
            for (const srv of candidates) {
              if (remainingToApply <= 0) break;
              const agreed = Number(srv.agreedPrice) || 0;
              const currentSrvPaid = Number(srv.paidAmount) || 0;
              const room = Math.max(0, agreed - currentSrvPaid);
              if (room > 0) {
                const applyAmt = Math.min(room, remainingToApply);
                srv.paidAmount = currentSrvPaid + applyAmt;
                remainingToApply -= applyAmt;
              }
            }
          }

          // If payment exceeds agreed prices or agreedPrice was 0, add remaining to first active service
          if (remainingToApply > 0 && candidates[0]) {
            candidates[0].paidAmount = (Number(candidates[0].paidAmount) || 0) + remainingToApply;
          }
        }

        await client.save();
      }

      // Sync matching non-cancelled Project paidAmount if Client has tracked projects
      const linkedProjects = await Project.find({
        client: invoice.clientId,
        stage: { $ne: 'Cancelled' },
      }).sort({ createdAt: 1 });
      if (linkedProjects.length > 0) {
        let projRemaining = numericAmount;
        for (const proj of linkedProjects) {
          if (projRemaining <= 0) break;
          const budget = Number(proj.budget) || 0;
          const currPaid = Number(proj.paidAmount) || 0;
          const room = Math.max(0, budget - currPaid);
          if (room > 0) {
            const apply = Math.min(room, projRemaining);
            proj.paidAmount = currPaid + apply;
            projRemaining -= apply;
            await proj.save();
          }
        }
        if (projRemaining > 0) {
          linkedProjects[0].paidAmount = (Number(linkedProjects[0].paidAmount) || 0) + projRemaining;
          await linkedProjects[0].save();
        }
      }
    } catch (syncErr) {
      console.error('Failed to sync Client/Project paidAmount after payment:', syncErr.message);
    }

    const updatedInvoice = await Document.findById(invoice._id)
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role');

    const populatedPayment = await Payment.findById(payment._id)
      .populate('clientId', 'companyName division gstId')
      .populate('invoiceId', 'invoiceNo templateType totalAmount paidAmount balanceDue status')
      .populate('recordedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Payment of ₹${numericAmount.toLocaleString('en-IN')} recorded successfully.`,
      data: {
        invoice: normalizeDocument(updatedInvoice),
        payment: populatedPayment,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all recorded payments
// @route   GET /api/accounts/payments
// @access  Private (Director, Accountant)
exports.getPayments = async (req, res) => {
  try {
    const { clientId, method, search } = req.query;
    const filter = {};
    if (clientId) filter.clientId = clientId;
    if (method && method !== 'All') filter.method = method;

    let payments = await Payment.find(filter)
      .populate('clientId', 'companyName division gstId email phone')
      .populate('invoiceId', 'invoiceNo date templateType totalAmount paidAmount balanceDue status')
      .populate('recordedBy', 'name email role')
      .sort({ createdAt: -1 });

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      payments = payments.filter((p) => {
        const invNo = String(p.invoiceId?.invoiceNo || '').toLowerCase();
        const clientName = String(p.clientId?.companyName || '').toLowerCase();
        const ref = String(p.referenceNo || '').toLowerCase();
        const notes = String(p.notes || '').toLowerCase();
        return invNo.includes(q) || clientName.includes(q) || ref.includes(q) || notes.includes(q);
      });
    }

    res.status(200).json({
      success: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get basic billing info of clients for invoice creation dropdowns & client ledgers
// @route   GET /api/accounts/clients
// @access  Private (Director, Accountant)
exports.getBillingClients = async (req, res) => {
  try {
    const includeFrozen = req.query.includeFrozen === 'true';
    const filter = includeFrozen ? {} : { status: { $ne: 'Cancelled' } };

    const clients = await Client.find(filter)
      .select('companyName gstId address phone email division status')
      .sort({ companyName: 1 });

    res.status(200).json({
      success: true,
      count: clients.length,
      data: clients,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Helper: notify all users with a specific role or specific target user
const notifyInvoiceRecipients = async (targetUserIds, title, message) => {
  try {
    const uniqueIds = [...new Set((targetUserIds || []).map((id) => String(id)).filter(Boolean))];
    if (uniqueIds.length === 0) return;
    await Notification.insertMany(
      uniqueIds.map((uid) => ({
        user: uid,
        title,
        message,
        type: 'invoice',
        isRead: false,
      }))
    );
  } catch (err) {
    console.error('Failed to send invoice notification:', err.message);
  }
};

// @desc    Update an unapproved Draft / Rejected invoice (Locked once Approved)
// @route   PUT /api/accounts/invoices/:id
// @access  Private (Director, Accountant)
exports.updateInvoice = async (req, res) => {
  try {
    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    if (invoice.status === 'Approved' || Boolean(invoice.approvedBy) || invoice.status === 'Paid') {
      return res.status(403).json({
        success: false,
        message: 'Approved/Signed invoices are locked and cannot be edited. Cancel and reissue if changes are required.',
      });
    }

    const { templateType, invoiceData, status: requestedStatus, returnJson } = req.body;
    const data = invoiceData || req.body;
    const nextTemplate = templateType || invoice.templateType;

    let docType = 'invoice';
    if (nextTemplate.includes('quotation')) docType = 'quotation';
    else if (nextTemplate.includes('proforma')) docType = 'proforma';
    else if (nextTemplate.includes('tax')) docType = 'tax_invoice';

    const clientDoc = data.clientId
      ? await Client.findById(data.clientId)
      : await Client.findById(invoice.clientId);

    const totalAmount = Number(data.totalAmount ?? invoice.totalAmount) || 0;
    const paidAmount = Number(data.paidAmount ?? invoice.paidAmount) || 0;
    const balanceDue = Math.max(0, totalAmount - paidAmount);

    invoice.clientId = clientDoc?._id || invoice.clientId;
    invoice.templateType = nextTemplate;
    invoice.division =
      data.division ||
      (nextTemplate.toLowerCase().startsWith('jina') ? 'Jina Groups' : clientDoc?.division || invoice.division);
    invoice.invoiceNo = data.invoiceNo || invoice.invoiceNo;
    invoice.date = data.date || invoice.date;
    invoice.items = Array.isArray(data.items) ? data.items : invoice.items;
    invoice.totalAmount = totalAmount;
    invoice.paidAmount = paidAmount;
    invoice.dueAmount = balanceDue;
    invoice.balanceDue = balanceDue;
    invoice.discount = Number(data.discount ?? invoice.discount) || 0;
    invoice.taxableValue = Number(data.taxableValue ?? totalAmount) || 0;
    invoice.cgst = Number(data.cgst ?? invoice.cgst) || 0;
    invoice.sgst = Number(data.sgst ?? invoice.sgst) || 0;
    invoice.clientName = data.clientName || clientDoc?.companyName || invoice.clientName;
    invoice.clientAddress = data.clientAddress ?? clientDoc?.address ?? invoice.clientAddress;
    invoice.clientGstin = data.clientGstin ?? clientDoc?.gstId ?? invoice.clientGstin;
    invoice.clientMobile = data.clientMobile ?? clientDoc?.phone ?? invoice.clientMobile;
    if (data.terms !== undefined) {
      invoice.terms = String(data.terms || '').trim();
    }

    if (requestedStatus && ['Draft', 'Pending Approval'].includes(requestedStatus)) {
      invoice.status = requestedStatus;
      if (requestedStatus === 'Pending Approval') {
        invoice.approvalRequestedBy = req.user.id;
        invoice.rejectionReason = '';
      }
    } else if (invoice.status === 'Rejected') {
      invoice.status = 'Draft';
    }

    const pdfPayload = {
      templateType: invoice.templateType,
      clientId: invoice.clientId,
      invoiceNo: invoice.invoiceNo,
      docNumber: invoice.invoiceNo,
      date: invoice.date,
      clientName: invoice.clientName,
      clientAddress: invoice.clientAddress,
      clientGstin: invoice.clientGstin,
      clientMobile: invoice.clientMobile,
      items: invoice.items,
      totalAmount,
      paidAmount,
      discount: invoice.discount,
      taxableValue: invoice.taxableValue,
      cgst: invoice.cgst,
      sgst: invoice.sgst,
      due: balanceDue,
      terms: invoice.terms || '',
      isApproved: false,
    };

    try {
      pdfPayload.amountInWords = `${numberToWords.toWords(Math.round(totalAmount))} only`;
    } catch {
      pdfPayload.amountInWords = '';
    }

    const streamTarget = returnJson ? null : res;
    const pdfBuffer = await generateInvoicePDF(pdfPayload, docType, streamTarget);
    invoice.pdfData = pdfBuffer;
    await invoice.save();

    if (invoice.status === 'Pending Approval') {
      const directors = await User.find({ role: 'director' }).select('_id');
      await notifyInvoiceRecipients(
        directors.map((d) => d._id),
        `Invoice Resubmitted for Approval: ${invoice.invoiceNo}`,
        `${req.user.name || 'Accountant'} submitted invoice ${invoice.invoiceNo} for approval.`
      );
    }

    if (returnJson) {
      const populated = await Document.findById(invoice._id)
        .select('-pdfData')
        .populate('clientId', 'companyName division gstId email phone address')
        .populate('createdBy', 'name email role')
        .populate('approvalRequestedBy', 'name email role')
        .populate('approvedBy', 'name email role');
      return res.status(200).json({
        success: true,
        message: 'Invoice updated successfully.',
        data: normalizeDocument(populated || invoice),
      });
    }
  } catch (error) {
    console.error('❌ UPDATE INVOICE ERROR:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: error.message });
    }
  }
};

// @desc    Accountant/Director sends an invoice for Director E-Sign & Approval
// @route   PUT /api/accounts/invoices/:id/send-approval
// @access  Private (Director, Accountant)
exports.sendForApproval = async (req, res) => {
  try {
    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    if (invoice.status === 'Approved' || Boolean(invoice.approvedBy)) {
      return res.status(400).json({
        success: false,
        message: 'This invoice is already approved and digitally signed.',
      });
    }

    if (invoice.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cancelled invoices cannot be sent for approval.',
      });
    }

    invoice.status = 'Pending Approval';
    invoice.approvalRequestedBy = req.user.id;
    invoice.rejectionReason = '';
    await invoice.save();

    const directors = await User.find({ role: 'director' }).select('_id');
    await notifyInvoiceRecipients(
      directors.map((d) => d._id),
      `Invoice Pending Approval: ${invoice.invoiceNo}`,
      `${req.user.name || 'Accountant'} requested E-Signature approval for ${invoice.invoiceNo} (₹${Number(invoice.totalAmount || 0).toLocaleString('en-IN')}).`
    );

    const populated = await Document.findById(invoice._id)
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role')
      .populate('approvalRequestedBy', 'name email role')
      .populate('approvedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Invoice ${invoice.invoiceNo} sent for Director approval.`,
      data: normalizeDocument(populated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all invoices awaiting Director E-Signature approval
// @route   GET /api/accounts/approvals
// @access  Private (Director Only)
exports.getPendingApprovals = async (req, res) => {
  try {
    const docs = await Document.find({ status: 'Pending Approval' })
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role')
      .populate('approvalRequestedBy', 'name email role')
      .sort({ updatedAt: -1 });

    const approvals = docs.map(normalizeDocument);

    res.status(200).json({
      success: true,
      count: approvals.length,
      data: approvals,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Director approves invoice, embeds signature + seal into PDF, saves signed PDF & notifies Accountant
// @route   PUT /api/accounts/invoices/:id/approve
// @access  Private (Director Only)
exports.approveInvoice = async (req, res) => {
  try {
    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    if (invoice.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve a cancelled invoice.',
      });
    }

    const clientDoc = await Client.findById(invoice.clientId);
    let docType = 'invoice';
    const templateType = invoice.templateType || 'jina_proforma';
    if (templateType.includes('quotation')) docType = 'quotation';
    else if (templateType.includes('proforma')) docType = 'proforma';
    else if (templateType.includes('tax')) docType = 'tax_invoice';

    const approvedAt = new Date();
    const approvedDateStr = approvedAt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const pdfPayload = {
      clientId: invoice.clientId,
      invoiceNo: invoice.invoiceNo,
      docNumber: invoice.invoiceNo,
      date: invoice.date,
      clientName: invoice.clientName || clientDoc?.companyName || 'Valued Client',
      clientAddress: invoice.clientAddress || clientDoc?.address || '',
      clientGstin: invoice.clientGstin || clientDoc?.gstId || 'N/A',
      clientMobile: invoice.clientMobile || clientDoc?.phone || '',
      items:
        invoice.items && invoice.items.length > 0
          ? invoice.items
          : [{ description: 'Professional Services', amount: invoice.totalAmount }],
      totalAmount: invoice.totalAmount,
      paidAmount: invoice.paidAmount || 0,
      discount: invoice.discount || 0,
      taxableValue: invoice.taxableValue || invoice.totalAmount,
      cgst: invoice.cgst || 0,
      sgst: invoice.sgst || 0,
      due: Math.max(0, (Number(invoice.totalAmount) || 0) - (Number(invoice.paidAmount) || 0)),
      templateType,
      terms: invoice.terms || '',
      isApproved: true,
      approvedByName: req.user.name || 'Director',
      approvedDateStr,
    };

    try {
      pdfPayload.amountInWords = `${numberToWords.toWords(Math.round(invoice.totalAmount || 0))} only`;
    } catch {
      pdfPayload.amountInWords = '';
    }

    const signedPdfBuffer = await generateInvoicePDF(pdfPayload, docType, null);

    invoice.pdfData = signedPdfBuffer;
    invoice.pdfContentType = 'application/pdf';
    invoice.status = 'Approved';
    invoice.approvedBy = req.user.id;
    invoice.approvedAt = approvedAt;
    invoice.rejectionReason = '';
    invoice.signedPdfUrl = `/api/documents/${invoice._id}/pdf`;
    await invoice.save();

    // Notify requesting Accountant (and all Accountants)
    const accountants = await User.find({ role: 'accountant' }).select('_id');
    const notifyTargets = [
      invoice.approvalRequestedBy,
      invoice.createdBy,
      ...accountants.map((a) => a._id),
    ].filter((id) => id && String(id) !== String(req.user.id));

    await notifyInvoiceRecipients(
      notifyTargets,
      `Invoice ${invoice.invoiceNo} approved and signed.`,
      `Director ${req.user.name || ''} approved and digitally signed invoice ${invoice.invoiceNo}.`
    );

    const populated = await Document.findById(invoice._id)
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role')
      .populate('approvalRequestedBy', 'name email role')
      .populate('approvedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Invoice ${invoice.invoiceNo} approved and digitally stamped!`,
      data: normalizeDocument(populated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Director rejects invoice with reason & notifies Accountant to edit and resubmit
// @route   PUT /api/accounts/invoices/:id/reject
// @access  Private (Director Only)
exports.rejectInvoice = async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required.',
      });
    }

    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    if (invoice.status === 'Approved' || Boolean(invoice.approvedBy)) {
      return res.status(400).json({
        success: false,
        message: 'Approved/Signed invoices cannot be rejected.',
      });
    }

    const cleanReason = String(reason).trim();
    invoice.status = 'Rejected';
    invoice.rejectionReason = cleanReason;
    invoice.approvedBy = null;
    invoice.approvedAt = null;
    invoice.signedPdfUrl = '';
    await invoice.save();

    const accountants = await User.find({ role: 'accountant' }).select('_id');
    const notifyTargets = [
      invoice.approvalRequestedBy,
      invoice.createdBy,
      ...accountants.map((a) => a._id),
    ].filter((id) => id && String(id) !== String(req.user.id));

    await notifyInvoiceRecipients(
      notifyTargets,
      `Invoice Rejected: ${invoice.invoiceNo}`,
      `Invoice ${invoice.invoiceNo} was rejected by Director (${cleanReason}). Please edit and resubmit.`
    );

    const populated = await Document.findById(invoice._id)
      .select('-pdfData')
      .populate('clientId', 'companyName division gstId email phone address')
      .populate('createdBy', 'name email role')
      .populate('approvalRequestedBy', 'name email role');

    res.status(200).json({
      success: true,
      message: `Invoice ${invoice.invoiceNo} rejected and returned to Accountant.`,
      data: normalizeDocument(populated),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete an invoice (and clean up any linked payment records)
// @route   DELETE /api/accounts/invoices/:id
// @access  Private (Director, Accountant - Accountant restricted on Approved/Paid)
exports.deleteInvoice = async (req, res) => {
  try {
    const invoice = await Document.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }

    const isProtectedInvoice =
      invoice.status === 'Approved' ||
      Boolean(invoice.approvedBy) ||
      invoice.status === 'Paid' ||
      Number(invoice.paidAmount) > 0;

    if (req.user.role !== 'director' && isProtectedInvoice) {
      return res.status(403).json({
        success: false,
        message: 'Approved or paid invoices can only be deleted by a Director.',
      });
    }

    await Payment.deleteMany({ invoiceId: invoice._id });
    await Document.findByIdAndDelete(invoice._id);

    res.status(200).json({
      success: true,
      message: `Invoice ${invoice.invoiceNo} deleted successfully.`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
