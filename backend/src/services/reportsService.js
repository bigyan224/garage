const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');
const { adToBs, bsToAd, formatBs, kathmanduYmd, MONTHS_EN, MONTHS_NE } = require('../utils/nepalDate');

const DAY_MS = 86400000;
const KATHMANDU_OFFSET_MS = (5 * 60 + 45) * 60000;

function utcMidnightOf(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

const { garageFilter } = require('./scope');

async function gf(garageId) {
  return garageId ? garageFilter({ garageId }) : {};
}

// Daily sales heat-map data for one BS month: services + quick sales totals
// per BS day (the Reports calendar shades each circle by this amount).
async function getCalendarMonth(bsYear, bsMonth, garageId) {
  const monthNameEn = MONTHS_EN[bsMonth - 1];
  if (!monthNameEn) throw new ApiError(400, 'bsMonth must be 1-12');

  let monthStart;
  let monthEnd;
  try {
    monthStart = utcMidnightOf(bsToAd(bsYear, bsMonth, 1));
    const next = bsMonth === 12 ? bsToAd(bsYear + 1, 1, 1) : bsToAd(bsYear, bsMonth + 1, 1);
    monthEnd = utcMidnightOf(next);
  } catch (e) {
    throw new ApiError(400, e.message);
  }

  const daysInMonth = Math.round((monthEnd - monthStart) / DAY_MS);
  const days = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    sales: 0,
    moneyReceived: 0,
    servicesCount: 0,
  }));

  const base = await gf(garageId);
  const range = { ...base, serviceDate: { $gte: monthStart, $lt: monthEnd } };
  const saleRange = { ...base, date: { $gte: monthStart, $lt: monthEnd } };
  const [services, sales] = await Promise.all([
    ServiceRecord.find(range).select('serviceDate totalCost amountPaid'),
    Sale.find(saleRange).select('date totalCost amountPaid'),
  ]);

  for (const s of services) {
    const bs = adToBs(s.serviceDate);
    if (bs.bsYear !== bsYear || bs.month !== bsMonth) continue;
    const d = days[bs.day - 1];
    if (!d) continue;
    d.sales += s.totalCost || 0;
    d.moneyReceived += s.amountPaid || 0;
    d.servicesCount += 1;
  }
  for (const s of sales) {
    const bs = adToBs(s.date);
    if (bs.bsYear !== bsYear || bs.month !== bsMonth) continue;
    const d = days[bs.day - 1];
    if (!d) continue;
    d.sales += s.totalCost || 0;
    d.moneyReceived += s.amountPaid || 0;
  }

  return {
    bsYear,
    bsMonth,
    monthNameEn,
    monthNameNe: MONTHS_NE[bsMonth - 1],
    daysInMonth,
    maxSales: Math.max(0, ...days.map((d) => d.sales)),
    totalSales: days.reduce((sum, d) => sum + d.sales, 0),
    days,
  };
}

function bsMonthRange(bsYear, bsMonth) {
  const monthStart = utcMidnightOf(bsToAd(bsYear, bsMonth, 1));
  const next = bsMonth === 12 ? bsToAd(bsYear + 1, 1, 1) : bsToAd(bsYear, bsMonth + 1, 1);
  return { start: monthStart, end: utcMidnightOf(next) };
}

async function sumRange(start, end, garageId, dateFieldSvc = 'serviceDate') {
  const base = await gf(garageId);
  const [services, sales, expenses] = await Promise.all([
    ServiceRecord.find({ ...base, [dateFieldSvc]: { $gte: start, $lt: end } }).select('totalCost amountPaid'),
    Sale.find({ ...base, date: { $gte: start, $lt: end } }).select('totalCost amountPaid'),
    Expense.find({ ...base, date: { $gte: start, $lt: end } }).select('amount'),
  ]);
  const sold = [...services, ...sales];
  const salesAmount = sold.reduce((s, r) => s + (r.totalCost || 0), 0);
  const moneyReceived = sold.reduce((s, r) => s + (r.amountPaid || 0), 0);
  const expensesTotal = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  return {
    servicesCount: services.length,
    salesCount: sales.length,
    transactions: services.length + sales.length,
    salesAmount,
    moneyReceived,
    dueAmount: sold.reduce((s, r) => s + Math.max((r.totalCost || 0) - (r.amountPaid || 0), 0), 0),
    expenses: expensesTotal,
    avgPerTransaction: services.length + sales.length > 0 ? salesAmount / (services.length + sales.length) : 0,
    net: moneyReceived - expensesTotal,
  };
}

// Period totals for the Reports Day/Month/Year switch.
async function getPeriodSummary({ period, bsYear, bsMonth, date, garageId }) {
  if (period === 'day') {
    const m = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) throw new ApiError(400, 'Query ?date=YYYY-MM-DD is required for period=day');
    const [, y, mo, d] = m.map(Number);
    const start = new Date(Date.UTC(y, mo - 1, d) - KATHMANDU_OFFSET_MS);
    return { period, ...(await sumRange(start, new Date(start.getTime() + DAY_MS), garageId)) };
  }
  if (period === 'month') {
    if (!bsYear || !bsMonth) throw new ApiError(400, 'Query ?bsYear=&bsMonth= required for period=month');
    const { start, end } = bsMonthRange(Number(bsYear), Number(bsMonth));
    return { period, bsYear: Number(bsYear), bsMonth: Number(bsMonth), ...(await sumRange(start, end, garageId)) };
  }
  if (period === 'year') {
    if (!bsYear) throw new ApiError(400, 'Query ?bsYear= required for period=year');
    const start = utcMidnightOf(bsToAd(Number(bsYear), 1, 1));
    const end = utcMidnightOf(bsToAd(Number(bsYear) + 1, 1, 1));
    return { period, bsYear: Number(bsYear), ...(await sumRange(start, end, garageId)) };
  }
  throw new ApiError(400, 'period must be day, month or year');
}

// Services of one AD calendar day (Kathmandu), plus day summary.
async function getDayServices(dateStr, garageId) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new ApiError(400, 'Query ?date=YYYY-MM-DD is required');
  const [, y, mo, d] = m.map(Number);
  const start = new Date(Date.UTC(y, mo - 1, d) - KATHMANDU_OFFSET_MS);
  const end = new Date(start.getTime() + DAY_MS);

  const base = await gf(garageId);
  const [services, expenses, daySales] = await Promise.all([
    ServiceRecord.find({ ...base, serviceDate: { $gte: start, $lt: end } })
      .sort({ serviceDate: -1, createdAt: -1 })
      .populate({ path: 'vehicle', populate: { path: 'customer' } }),
    Expense.find({ ...base, date: { $gte: start, $lt: end } }).select('amount'),
    Sale.find({ ...base, date: { $gte: start, $lt: end } }).select('totalCost amountPaid'),
  ]);

  const dayDate = new Date(Date.UTC(y, mo - 1, d, 12));
  const svcSales = services.reduce((s, r) => s + (r.totalCost || 0), 0);
  const svcReceived = services.reduce((s, r) => s + (r.amountPaid || 0), 0);
  const svcDue = services.reduce((s, r) => s + Math.max((r.totalCost || 0) - (r.amountPaid || 0), 0), 0);
  const summary = {
    count: services.length,
    salesCount: daySales.length,
    transactions: services.length + daySales.length,
    salesAmount: svcSales + daySales.reduce((s, r) => s + (r.totalCost || 0), 0),
    moneyReceived: svcReceived + daySales.reduce((s, r) => s + (r.amountPaid || 0), 0),
    dueAmount: svcDue + daySales.reduce((s, r) => s + Math.max((r.totalCost || 0) - (r.amountPaid || 0), 0), 0),
    expenses: expenses.reduce((s, e) => s + (e.amount || 0), 0),
  };

  return {
    date: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    bs: formatBs(dayDate),
    summary,
    services,
  };
}

module.exports = { getCalendarMonth, getDayServices, getPeriodSummary };
