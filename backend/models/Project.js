const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    projectName: {
      type: String,
      required: [true, 'Please provide a project name'],
      trim: true,
    },
    projectType: {
      type: String,
      enum: [
        'Web Development',
        'Event Management',
        'Photography',
        'Videography',
        'Video Editing',
        'Photoshop / Graphic Design',
        'Stage & Lighting',
        'Other',
      ],
      default: 'Other',
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: [true, 'Please select a client for this project'],
    },
    stage: {
      type: String,
      enum: ['Planning', 'Development', 'Testing', 'Deployment', 'Completed', 'Cancelled'],
      default: 'Development',
    },
    autoCreated: {
      type: Boolean,
      default: false,
    },
    assignedTeam: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    budget: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deadline: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      default: '',
      trim: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledBy: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
