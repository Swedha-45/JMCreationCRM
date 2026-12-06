const mongoose = require('mongoose');

const internLogSchema = new mongoose.Schema({
  intern: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['Daily Log', 'Win', 'Blocker'],
    required: [true, 'Log type is required'],
    default: 'Daily Log',
  },
  content: {
    type: String,
    required: [true, 'Log content is required'],
    trim: true,
  },
  feedback: {
    type: String,
    default: '',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('InternLog', internLogSchema);
