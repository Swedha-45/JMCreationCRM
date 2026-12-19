const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAccountsSummary,
  getInvoices,
  createInvoice,
  updateInvoice,
  sendForApproval,
  getPendingApprovals,
  approveInvoice,
  rejectInvoice,
  deleteInvoice,
  recordInvoicePayment,
  getPayments,
  getBillingClients,
} = require('../controllers/accountsController');
const {
  getSalaries,
  createSalary,
  updateSalary,
  getSalarySummary,
  getExpenses,
  createExpense,
  deleteExpense,
  getExpensesSummary,
  getFinanceProjects,
} = require('../controllers/financeController');

// Strictly protected for Director and Accountant roles ONLY
router.use(protect);
router.use(authorize('director', 'accountant'));

router.get('/summary', getAccountsSummary);
router.get('/invoices', getInvoices);
router.post('/invoices', createInvoice);
router.put('/invoices/:id', updateInvoice);
router.delete('/invoices/:id', deleteInvoice);
router.put('/invoices/:id/send-approval', sendForApproval);
router.put('/invoices/:id/payment', recordInvoicePayment);
router.get('/payments', getPayments);
router.get('/clients', getBillingClients);
router.get('/projects', getFinanceProjects);

// Salary Payroll routes
router.get('/salary/summary', getSalarySummary);
router.get('/salary', getSalaries);
router.post('/salary', createSalary);
router.put('/salary/:id', updateSalary);

// Company Expenses routes
router.get('/expenses/summary', getExpensesSummary);
router.get('/expenses', getExpenses);
router.post('/expenses', createExpense);
router.delete('/expenses/:id', deleteExpense);

// Director ONLY E-Sign & Approval Queue routes
router.get('/approvals', authorize('director'), getPendingApprovals);
router.put('/invoices/:id/approve', authorize('director'), approveInvoice);
router.put('/invoices/:id/reject', authorize('director'), rejectInvoice);

module.exports = router;
