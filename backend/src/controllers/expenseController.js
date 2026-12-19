const asyncHandler = require('../utils/asyncHandler');
const expenseService = require('../services/expenseService');

const createExpense = asyncHandler(async (req, res) => {
  const expense = await expenseService.createExpense(req.body, req.garageId);
  res.status(201).json({ success: true, data: { expense } });
});

const listExpenses = asyncHandler(async (req, res) => {
  const expenses = await expenseService.listExpenses(req.query.limit, req.garageId);
  res.json({ success: true, data: { expenses } });
});

module.exports = { createExpense, listExpenses };
