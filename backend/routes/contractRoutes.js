const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getContracts,
  createContract,
  signContract,
  deleteContract,
} = require('../controllers/contractController');

router.use(protect);
router.use(authorize('director'));

router.route('/').get(getContracts).post(createContract);
router.put('/:id/sign', signContract);
router.delete('/:id', deleteContract);

module.exports = router;
