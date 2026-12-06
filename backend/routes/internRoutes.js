const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createLog,
  getLogs,
  addFeedback,
} = require('../controllers/internController');

// Create a new log entry (Interns submit logs for themselves)
router.post('/log', protect, authorize('intern', 'director'), createLog);

// Fetch logs for a specific intern (Directors & Employees can view any; Interns only their own)
router.get('/logs/:internId', protect, authorize('director', 'employee', 'intern'), getLogs);

// Save mentor feedback on a specific log entry (Director only)
router.put('/log/:logId', protect, authorize('director'), addFeedback);

module.exports = router;
