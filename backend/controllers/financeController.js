const SalaryRecord = require('../models/SalaryRecord');
const Expense = require('../models/Expense');
const Document = require('../models/Document');
const Project = require('../models/Project');
const User = require('../models/User');

// ==========================================
// SALARY PAYROLL CONTROLLERS
// ==========================================

// @desc    List all salary records populated with employee name/role
// @route   GET /api/accounts/salary
// @access  Private (Director, Accountant)
exports.getSalaries = async (req, res) => {
  try {
    const { month, status, search } = req.query;
    const filter = {};
    if (month && month !== 'All') {
      filter.month = month;
    }
    if (status && status !== 'All') {
      filter.status = status;
    }

    let records = await SalaryRecord.find(filter)
      .populate('employee', 'name email role')
      .populate('recordedBy', 'name email role')
      .sort({ createdAt: -1 });

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      records = records.filter((r) => {
        const empName = String(r.employee?.name || '').toLowerCase();
        const empRole = String(r.employee?.role || '').toLowerCase();
        const ref = String(r.referenceNo || '').toLowerCase();
        const notes = String(r.notes || '').toLowerCase();
        return (
          empName.includes(q) ||
          empRole.includes(q) ||
          ref.includes(q) ||
          notes.includes(q)
        );
      });
    }

    res.status(200).json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create salary record & auto-calculate netPaid
// @route   POST /api/accounts/salary
// @access  Private (Director, Accountant)
exports.createSalary = async (req, res) => {
  try {
    const {
      employee,
      month,
      baseSalary,
      bonus = 0,
      deductions = 0,
      status = 'Paid',
      paidDate,
      paymentMethod = '',
      referenceNo = '',
      proofUrl = '',
      notes = '',
    } = req.body;

    if (!employee || !month || baseSalary === undefined || baseSalary === '') {
      return res.status(400).json({
        success: false,
        message: 'Employee, month, and base salary are required.',
      });
    }

    const employeeUser = await User.findById(employee).select('_id name role');
    if (!employeeUser) {
      return res.status(404).json({
        success: false,
        message: 'Selected employee was not found.',
      });
    }

    const numericBase = Math.max(0, Number(baseSalary) || 0);
    const numericBonus = Math.max(0, Number(bonus) || 0);
    const numericDeductions = Math.max(0, Number(deductions) || 0);
    const netPaid = Math.max(0, numericBase + numericBonus - numericDeductions);

    const normalizedStatus = ['Pending', 'Paid'].includes(status) ? status : 'Paid';
    const resolvedPaidDate =
      normalizedStatus === 'Paid' ? (paidDate ? new Date(paidDate) : new Date()) : null;

    const created = await SalaryRecord.create({
      employee,
      month: String(month).trim(),
      baseSalary: numericBase,
      bonus: numericBonus,
      deductions: numericDeductions,
      netPaid,
      status: normalizedStatus,
      paidDate: resolvedPaidDate,
      paymentMethod: String(paymentMethod || '').trim(),
      referenceNo: String(referenceNo || '').trim(),
      proofUrl: String(proofUrl || ''),
      notes: String(notes || '').trim(),
      recordedBy: req.user.id,
    });

    const populated = await SalaryRecord.findById(created._id)
      .populate('employee', 'name email role')
      .populate('recordedBy', 'name email role');

    res.status(201).json({
      success: true,
      message: 'Salary record saved successfully.',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update salary record or mark as Paid
// @route   PUT /api/accounts/salary/:id
// @access  Private (Director, Accountant)
exports.updateSalary = async (req, res) => {
  try {
    const record = await SalaryRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Salary record not found.' });
    }

    const {
      month,
      baseSalary,
      bonus,
      deductions,
      status,
      paidDate,
      paymentMethod,
      referenceNo,
      proofUrl,
      notes,
    } = req.body;

    if (month !== undefined) record.month = String(month).trim();
    if (baseSalary !== undefined) record.baseSalary = Math.max(0, Number(baseSalary) || 0);
    if (bonus !== undefined) record.bonus = Math.max(0, Number(bonus) || 0);
    if (deductions !== undefined) record.deductions = Math.max(0, Number(deductions) || 0);

    record.netPaid = Math.max(
      0,
      (Number(record.baseSalary) || 0) +
        (Number(record.bonus) || 0) -
        (Number(record.deductions) || 0)
    );

    if (paymentMethod !== undefined) record.paymentMethod = String(paymentMethod || '').trim();
    if (referenceNo !== undefined) record.referenceNo = String(referenceNo || '').trim();
    if (proofUrl !== undefined) record.proofUrl = String(proofUrl || '');
    if (notes !== undefined) record.notes = String(notes || '').trim();

    if (status && ['Pending', 'Paid'].includes(status)) {
      record.status = status;
    } else if (!status) {
      // Default action for PUT /salary/:id when called directly is marking as Paid
      record.status = 'Paid';
    }

    if (record.status === 'Paid') {
      record.paidDate = paidDate ? new Date(paidDate) : record.paidDate || new Date();
    } else {
      record.paidDate = null;
    }

    record.recordedBy = req.user.id;
    await record.save();

    const populated = await SalaryRecord.findById(record._id)
      .populate('employee', 'name email role')
      .populate('recordedBy', 'name email role');

    res.status(200).json({
      success: true,
      message:
        record.status === 'Paid'
          ? 'Salary marked as Paid.'
          : 'Salary record updated.',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get salary payroll summary metrics
// @route   GET /api/accounts/salary/summary
// @access  Private (Director, Accountant)
exports.getSalarySummary = async (req, res) => {
  try {
    const [records, activeEmployeesCount] = await Promise.all([
      SalaryRecord.find().select('month netPaid status paidDate'),
      User.countDocuments({ role: { $in: ['director', 'employee', 'intern', 'accountant'] } }),
    ]);

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonthIdx = now.getMonth();
    const currentMonthKey = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
    const currentMonthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toLowerCase();

    let totalPaidThisMonth = 0;
    let totalPaidAllTime = 0;
    let pendingCount = 0;
    let pendingAmount = 0;

    records.forEach((rec) => {
      const net = Number(rec.netPaid) || 0;
      if (rec.status === 'Paid') {
        totalPaidAllTime += net;
        const paidInCurrentMonth =
          rec.paidDate &&
          new Date(rec.paidDate).getFullYear() === currentYear &&
          new Date(rec.paidDate).getMonth() === currentMonthIdx;
        const recMonthLower = String(rec.month || '').trim().toLowerCase();
        if (
          recMonthLower === currentMonthKey ||
          recMonthLower === currentMonthLabel ||
          paidInCurrentMonth
        ) {
          totalPaidThisMonth += net;
        }
      } else {
        pendingCount += 1;
        pendingAmount += net;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        currentMonthKey,
        totalPaidThisMonth,
        totalPaidAllTime,
        pendingCount,
        pendingAmount,
        activeEmployeesCount,
        totalRecords: records.length,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// COMPANY EXPENSES CONTROLLERS
// ==========================================

// @desc    List all expenses with optional ?category= and ?search= filters
// @route   GET /api/accounts/expenses
// @access  Private (Director, Accountant)
exports.getExpenses = async (req, res) => {
  try {
    const { category, search } = req.query;
    const filter = {};
    if (category && category !== 'All') {
      filter.category = category;
    }

    let expenses = await Expense.find(filter)
      .populate('client', 'companyName division')
      .populate('project', 'projectName projectType')
      .populate('recordedBy', 'name email role')
      .sort({ date: -1, createdAt: -1 });

    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      expenses = expenses.filter((exp) => {
        const title = String(exp.title || '').toLowerCase();
        const cat = String(exp.category || '').toLowerCase();
        const clientName = String(exp.client?.companyName || '').toLowerCase();
        const projectName = String(exp.project?.projectName || '').toLowerCase();
        const ref = String(exp.referenceNo || '').toLowerCase();
        const notes = String(exp.notes || '').toLowerCase();
        return (
          title.includes(q) ||
          cat.includes(q) ||
          clientName.includes(q) ||
          projectName.includes(q) ||
          ref.includes(q) ||
          notes.includes(q)
        );
      });
    }

    res.status(200).json({
      success: true,
      count: expenses.length,
      data: expenses,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create company expense
// @route   POST /api/accounts/expenses
// @access  Private (Director, Accountant)
exports.createExpense = async (req, res) => {
  try {
    const {
      title,
      category = 'Other',
      client,
      project,
      amount,
      date,
      paymentMethod = '',
      referenceNo = '',
      proofUrl = '',
      notes = '',
    } = req.body;

    if (!title || !String(title).trim() || amount === undefined || amount === '' || !date) {
      return res.status(400).json({
        success: false,
        message: 'Expense title, amount, and date are required.',
      });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid non-negative expense amount.',
      });
    }

    const created = await Expense.create({
      title: String(title).trim(),
      category: category || 'Other',
      client: client && String(client).trim() ? client : null,
      project: project && String(project).trim() ? project : null,
      amount: numericAmount,
      date: new Date(date),
      paymentMethod: String(paymentMethod || '').trim(),
      referenceNo: String(referenceNo || '').trim(),
      proofUrl: String(proofUrl || ''),
      notes: String(notes || '').trim(),
      recordedBy: req.user.id,
    });

    const populated = await Expense.findById(created._id)
      .populate('client', 'companyName division')
      .populate('project', 'projectName projectType')
      .populate('recordedBy', 'name email role');

    res.status(201).json({
      success: true,
      message: 'Expense recorded successfully.',
      data: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete company expense
// @route   DELETE /api/accounts/expenses/:id
// @access  Private (Director, Accountant)
exports.deleteExpense = async (req, res) => {
  try {
    const expense = await Expense.findById(req.params.id);
    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense not found.' });
    }

    await Expense.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Expense deleted successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get company expenses summary (total expenses, category breakdown, net profit)
// @route   GET /api/accounts/expenses/summary
// @access  Private (Director, Accountant)
exports.getExpensesSummary = async (req, res) => {
  try {
    const [expenses, docs] = await Promise.all([
      Expense.find().select('category amount'),
      Document.find({ status: { $ne: 'Cancelled' } }).select('paidAmount'),
    ]);

    let totalExpenses = 0;
    const categoryMap = {};

    expenses.forEach((exp) => {
      const amt = Number(exp.amount) || 0;
      totalExpenses += amt;
      const cat = exp.category || 'Other';
      if (!categoryMap[cat]) {
        categoryMap[cat] = { category: cat, amount: 0, count: 0 };
      }
      categoryMap[cat].amount += amt;
      categoryMap[cat].count += 1;
    });

    const categoryBreakdown = Object.values(categoryMap).sort((a, b) => b.amount - a.amount);
    const collectedRevenue = docs.reduce((sum, doc) => sum + (Number(doc.paidAmount) || 0), 0);
    const netProfit = collectedRevenue - totalExpenses;

    res.status(200).json({
      success: true,
      data: {
        totalExpenses,
        collectedRevenue,
        netProfit,
        expenseCount: expenses.length,
        categoryBreakdown,
        topCategory: categoryBreakdown[0] || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Basic project dropdown list for linking company expenses cleanly under Finance RBAC
// @route   GET /api/accounts/projects
// @access  Private (Director, Accountant)
exports.getFinanceProjects = async (req, res) => {
  try {
    const projects = await Project.find({ stage: { $ne: 'Cancelled' } })
      .select('projectName projectType client stage')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
