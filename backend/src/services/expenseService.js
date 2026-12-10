const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');

async function createExpense(data) {
  if (!data || !String(data.title || '').trim()) {
    throw new ApiError(400, 'Expense title is required');
  }
  if (data.clientId) {
    const existing = await Expense.findOne({ clientId: data.clientId });
    if (existing) return existing;
  }
  return Expense.create({
    clientId: data.clientId || undefined,
    title: data.title,
    category: data.category || 'Other',
    amount: data.amount,
    date: data.date || undefined,
    notes: data.notes || '',
  });
}

async function listExpenses(limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  return Expense.find().sort({ date: -1, createdAt: -1 }).limit(safeLimit);
}

module.exports = { createExpense, listExpenses };
