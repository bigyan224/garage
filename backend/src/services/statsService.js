const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const { kathmanduYmd, formatBs } = require('../utils/nepalDate');

// "Today" for a Nepali garage is the Asia/Kathmandu calendar day
// (UTC+05:45, no DST): [local midnight, next local midnight) in UTC terms.
function kathmanduTodayRange() {
  const { year, month, day } = kathmanduYmd(new Date());
  const startUtc = Date.UTC(year, month - 1, day) - (5 * 60 + 45) * 60000;
  return { start: new Date(startUtc), end: new Date(startUtc + 86400000) };
}

function dueOf(doc) {
  return Math.max((doc.totalCost || 0) - (doc.amountPaid || 0), 0);
}

async function getDashboardStats() {
  const { start, end } = kathmanduTodayRange();
  const todayFilter = { $gte: start, $lt: end };

  const [vehicles, customers, services, servicesToday, activeServices] = await Promise.all([
    Vehicle.countDocuments(),
    Customer.countDocuments(),
    ServiceRecord.countDocuments(),
    ServiceRecord.countDocuments({ serviceDate: todayFilter }),
    ServiceRecord.countDocuments({
      $or: [{ status: 'in-progress' }, { status: { $exists: false } }],
    }),
  ]);

  const [todayServices, todaySales, todayExpenses, allServices, allSales] = await Promise.all([
    ServiceRecord.find({ serviceDate: todayFilter }).select('totalCost amountPaid'),
    Sale.find({ date: todayFilter }).select('totalCost amountPaid'),
    Expense.find({ date: todayFilter }).select('amount'),
    ServiceRecord.find({}).select('totalCost amountPaid'),
    Sale.find({}).select('totalCost amountPaid'),
  ]);

  const sum = (docs, fn) => docs.reduce((s, d) => s + fn(d), 0);

  // V1 simplification: money received today = payments on bills dated today
  // (garage payments are overwhelmingly same-day). Pending dues is exact.
  const moneyReceivedToday =
    sum(todayServices, (d) => d.amountPaid || 0) + sum(todaySales, (d) => d.amountPaid || 0);
  const salesToday =
    sum(todayServices, (d) => d.totalCost || 0) + sum(todaySales, (d) => d.totalCost || 0);
  const expensesToday = sum(todayExpenses, (d) => d.amount || 0);
  const pendingDues = sum(allServices, dueOf) + sum(allSales, dueOf);

  return {
    vehicles,
    customers,
    services,
    servicesToday,
    activeServices,
    pendingCount: [...allServices, ...allSales].filter((d) => dueOf(d) > 0).length,
    moneyReceivedToday,
    salesToday,
    expensesToday,
    pendingDues,
    todayBS: formatBs(new Date()),
  };
}

module.exports = { getDashboardStats, kathmanduTodayRange };
