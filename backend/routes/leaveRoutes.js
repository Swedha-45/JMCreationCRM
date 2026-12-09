const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createLeave,
  getLeaves,
  updateLeaveStatus,
  deleteLeave,
} = require('../controllers/leaveController');

router.use(protect);

router.route('/').get(getLeaves).post(createLeave);
router.put('/:id/status', authorize('director'), updateLeaveStatus);
router.delete('/:id', deleteLeave);

module.exports = router;
