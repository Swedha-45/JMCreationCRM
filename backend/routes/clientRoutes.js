const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createClient,
  getClients,
  updateClient,
  addService,
  updateService,
  deleteClient,
} = require('../controllers/clientController');

// All routes below are protected and strictly for Directors
router.use(protect);
router.use(authorize('director'));

router.route('/')
  .get(getClients)
  .post(createClient);

router.route('/:id')
  .put(updateClient)
  .delete(deleteClient);

router.route('/:id/service')
  .put(addService);

router.route('/:id/service/:serviceId')
  .put(updateService);

module.exports = router;
