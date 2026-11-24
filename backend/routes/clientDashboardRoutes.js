const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { getClientDashboardData } = require('../controllers/clientDashboardController');

// All routes are protected by JWT
router.use(protect);

router.get('/', getClientDashboardData);

module.exports = router;
