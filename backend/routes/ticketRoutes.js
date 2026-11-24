const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  createTicket,
  getTickets,
  claimTicket,
  assignTicket,
  resolveTicket,
  updateTicket,
  deleteTicket,
} = require('../controllers/ticketController');

router.use(protect);

router.route('/')
  .get(getTickets)
  .post(createTicket);

router.route('/:id')
  .put(updateTicket)
  .delete(deleteTicket);

router.put('/:id/claim', claimTicket);
router.put('/:id/assign', assignTicket);
router.put('/:id/resolve', resolveTicket);

module.exports = router;
