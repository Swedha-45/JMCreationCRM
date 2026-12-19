const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');
const { inviteUser, getUserProfile, deleteUser, resetUserPassword } = require('../controllers/userController');
const { updateProfile, changePassword } = require('../controllers/authController');


// @desc    Get all users (with optional role query e.g. ?role=intern)
// @route   GET /api/users
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const filter = {};
    if (req.query.role) {
      filter.role = req.query.role;
    }

    // Role isolation: Interns cannot see Employees or Clients
    if (req.user.role === 'intern') {
      if (filter.role === 'employee' || filter.role === 'client') {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
      if (!filter.role) {
        filter.role = { $in: ['intern', 'director'] };
      }
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Invite a new User (Intern, Employee, Client, or Director) and send credentials email
// @route   POST /api/users/invite
// @access  Private (Director Only)
router.post('/invite', protect, authorize('director'), inviteUser);
// ... existing routes ...
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);
router.put('/:id/reset-password', protect, authorize('director'), resetUserPassword);
router.get('/:id', protect, authorize('director'), getUserProfile);
router.delete('/:id', protect, authorize('director'), deleteUser);

module.exports = router;
