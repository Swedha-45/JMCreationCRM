const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createClient,
  getClients,
  getClient360,
  updateClient,
  freezeClient,
  unfreezeClient,
  confirmProject,
  addService,
  updateService,
  deleteClient,
} = require('../controllers/clientController');

router.use(protect);

// Allow both Directors and Client (ownership validated inside getClient360) for 360 view
router.get('/:id/360', authorize('director', 'client'), getClient360);

// All routes below are strictly for Directors
router.use(authorize('director'));

router.route('/')
  .get(getClients)
  .post(createClient);

router.route('/:id')
  .put(updateClient)
  .delete(deleteClient);

router.put('/:id/freeze', freezeClient);
router.put('/:id/unfreeze', unfreezeClient);
router.post('/:id/confirm-project', confirmProject);

router.route('/:id/service')
  .put(addService);

router.route('/:id/service/:serviceId')
  .put(updateService);

module.exports = router;
