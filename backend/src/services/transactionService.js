const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const { formatBs } = require('../utils/nepalDate');

// Unified recent activity for the Home "Recent transactions" list.
const { garageFilter } = require('./scope');

async function listRecentTransactions(limit = 20, garageId) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const base = await garageFilter({ garageId });

  const [services, sales, expenses] = await Promise.all([
    ServiceRecord.find(base)
      .sort({ serviceDate: -1, createdAt: -1 })
      .limit(safeLimit)
      .populate({ path: 'vehicle', select: 'registrationNumber' }),
    Sale.find(base).sort({ date: -1, createdAt: -1 }).limit(safeLimit),
    Expense.find(base).sort({ date: -1, createdAt: -1 }).limit(safeLimit),
  ]);

  const items = [
    ...services.map((s) => ({
      id: s._id,
      type: 'service',
      date: s.serviceDate,
      dateBS: safeFormat(s.serviceDate),
      label: s.vehicle ? s.vehicle.registrationNumber : 'Service',
      detail: s.customerComplaint || s.workPerformed || 'Service',
      vehicleId: s.vehicle ? s.vehicle._id : null,
      amount: s.totalCost || 0,
      amountPaid: s.amountPaid || 0,
      dueAmount: Math.max((s.totalCost || 0) - (s.amountPaid || 0), 0),
    })),
    ...sales.map((s) => ({
      id: s._id,
      type: 'sale',
      date: s.date,
      dateBS: safeFormat(s.date),
      label: s.itemName,
      detail: s.customerName || 'Quick sale',
      vehicleId: null,
      amount: s.totalCost || 0,
      amountPaid: s.amountPaid || 0,
      dueAmount: Math.max((s.totalCost || 0) - (s.amountPaid || 0), 0),
    })),
    ...expenses.map((e) => ({
      id: e._id,
      type: 'expense',
      date: e.date,
      dateBS: safeFormat(e.date),
      label: e.title,
      detail: e.category || 'Expense',
      vehicleId: null,
      amount: e.amount || 0,
      amountPaid: e.amount || 0,
      dueAmount: 0,
    })),
  ];

  return items
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, safeLimit);
}

function safeFormat(date) {
  try {
    return formatBs(date);
  } catch {
    return null;
  }
}

module.exports = { listRecentTransactions };
