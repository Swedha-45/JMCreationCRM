const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { getAllCalls, addCallLog, getClientCalls, deleteCallLog } = require('../controllers/callController');

router.use(protect);
router.get('/', getAllCalls);
router.post('/', addCallLog);
router.get('/:clientId', getClientCalls);
router.delete('/:id', deleteCallLog);

module.exports = router;