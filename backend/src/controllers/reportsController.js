const asyncHandler = require('../utils/asyncHandler');
const reportsService = require('../services/reportsService');

const getCalendar = asyncHandler(async (req, res) => {
  const bsYear = Number(req.query.bsYear);
  const bsMonth = Number(req.query.bsMonth);
  if (!bsYear || !bsMonth) {
    return res.status(400).json({
      success: false,
      message: 'Query ?bsYear=2083&bsMonth=8 is required',
    });
  }
  const calendar = await reportsService.getCalendarMonth(bsYear, bsMonth, req.garageId);
  res.json({ success: true, data: calendar });
});

const getDay = asyncHandler(async (req, res) => {
  const day = await reportsService.getDayServices(req.query.date, req.garageId);
  res.json({ success: true, data: day });
});

const getSummary = asyncHandler(async (req, res) => {
  const summary = await reportsService.getPeriodSummary({
    period: req.query.period,
    bsYear: req.query.bsYear,
    bsMonth: req.query.bsMonth,
    date: req.query.date,
    garageId: req.garageId,
  });
  res.json({ success: true, data: summary });
});

module.exports = { getCalendar, getDay, getSummary };
