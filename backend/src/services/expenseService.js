const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');

const { garageFilter } = require('./scope');

async function gf(garageId) {
  return garageId ? garageFilter({ garageId }) : {};
}

async function createExpense(data, garageId) {
  if (!data || !String(data.title || '').trim()) {
    throw new ApiError(400, 'Expense title is required');
  }
  if (data.clientId) {
    const existing = await Expense.findOne({ clientId: data.clientId });
    if (existing) return existing;
  }
  return Expense.create({
    garage: garageId || undefined,
    clientId: data.clientId || undefined,
    title: data.title,
    category: data.category || 'Other',
    amount: data.amount,
    date: data.date || undefined,
    notes: data.notes || '',
  });
}

async function listExpenses(limit = 20, garageId) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  return Expense.find(await gf(garageId)).sort({ date: -1, createdAt: -1 }).limit(safeLimit);
}

module.exports = { createExpense, listExpenses };
