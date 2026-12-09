const mongoose = require('mongoose');

const contractSchema = new mongoose.Schema(
  {
    contractNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    clientName: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null,
    },
    documentType: {
      type: String,
      enum: ['NDA', 'MSA', 'Handover'],
      required: true,
      default: 'NDA',
    },
    status: {
      type: String,
      enum: ['Draft', 'Pending Sign', 'Signed'],
      default: 'Draft',
    },
    fileName: {
      type: String,
      default: '',
      trim: true,
    },
    fileData: {
      type: String,
      default: '',
    },
    requiresESignature: {
      type: Boolean,
      default: true,
    },
    lockedInVault: {
      type: Boolean,
      default: false,
    },
    signedBy: {
      type: String,
      default: '',
      trim: true,
    },
    signedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Contract', contractSchema);
