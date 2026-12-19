const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const transactionService = require('../services/transactionService');
const reminderService = require('../services/reminderService');
const serviceRecordService = require('../services/serviceRecordService');

// Home tab data: recent transactions, upcoming reminders, active services.
const transactionsRouter = express.Router();
transactionsRouter.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const transactions = await transactionService.listRecentTransactions(req.query.limit, req.garageId);
    res.json({ success: true, data: { transactions } });
  })
);

const remindersRouter = express.Router();
remindersRouter.get(
  '/upcoming',
  asyncHandler(async (req, res) => {
    const reminders = await reminderService.listUpcomingReminders(req.garageId);
    res.json({ success: true, data: { reminders } });
  })
);

const activeServicesRouter = express.Router();
activeServicesRouter.get(
  '/active',
  asyncHandler(async (req, res) => {
    const serviceRecords = await serviceRecordService.listActiveServiceRecords(req.query.limit, req.garageId);
    res.json({ success: true, data: { serviceRecords } });
  })
);

module.exports = { transactionsRouter, remindersRouter, activeServicesRouter };
