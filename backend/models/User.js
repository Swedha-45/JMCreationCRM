const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please add a name'],
  },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please add a valid email'],
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false, // Prevents password from being returned in API responses
  },
  tempPasswordPlain: {
    type: String,
    default: null,
    select: false, // Only exposed explicitly to Directors in HR profile until user changes password
  },
  role: {
    type: String,
    enum: ['director', 'employee', 'intern', 'client', 'accountant'],
    default: 'intern', // Default role if not specified
  },
  phone: {
    type: String,
  },
  whatsappNumber: {
    type: String,
    default: '',
  },
  githubUrl: {
    type: String,
    default: '',
    trim: true,
  },
  linkedinId: {
    type: String,
    default: '',
    trim: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);