const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const { formatBs } = require('../utils/nepalDate');
const { kathmanduTodayRange } = require('./statsService');

const DAY_MS = 86400000;
const OVERDUE_DAYS = 30;

function ageDays(date, todayStart) {
  return Math.floor((todayStart - new Date(date)) / DAY_MS);
}

function toItem(kind, doc, todayStart) {
  const due = Math.max((doc.totalCost || 0) - (doc.amountPaid || 0), 0);
  const date = kind === 'service' ? doc.serviceDate : doc.date;
  const vehicle = kind === 'service' ? doc.vehicle : null;
  return {
    id: doc._id,
    kind,
    date,
    dateBS: safeFormat(date),
    ageDays: ageDays(date, todayStart),
    label: kind === 'service' ? vehicle?.registrationNumber || 'Service' : doc.itemName,
    detail:
      kind === 'service'
        ? doc.customerComplaint || doc.workPerformed || 'Service'
        : doc.customerName || 'Quick sale',
    customerName: kind === 'service' ? vehicle?.customer?.name || '' : doc.customerName || '',
    customerPhone: kind === 'service' ? vehicle?.customer?.phone || '' : doc.customerPhone || '',
    vehicleId: vehicle?._id || null,
    totalCost: doc.totalCost || 0,
    amountPaid: doc.amountPaid || 0,
    dueAmount: due,
  };
}

// All unpaid/partial bills (services + quick sales), oldest first so the
// dues that need chasing float to the top — same ordering as store-pos.
const { garageFilter } = require('./scope');

async function listPendingDues(garageId) {
  const { start: todayStart } = kathmanduTodayRange();
  const base = await garageFilter({ garageId });

  const [services, sales] = await Promise.all([
    ServiceRecord.find({
      ...base,
      $expr: { $gt: ['$totalCost', { $ifNull: ['$amountPaid', 0] }] },
    })
      .sort({ serviceDate: 1 })
      .populate({ path: 'vehicle', populate: { path: 'customer' } }),
    Sale.find({
      ...base,
      $expr: { $gt: ['$totalCost', { $ifNull: ['$amountPaid', 0] }] },
    }).sort({ date: 1 }),
  ]);

  const items = [
    ...services.map((s) => toItem('service', s, todayStart)),
    ...sales.map((s) => toItem('sale', s, todayStart)),
  ]
    .filter((i) => i.dueAmount > 0)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const overdueItems = items.filter((i) => i.ageDays > OVERDUE_DAYS);

  return {
    totalReceivable: items.reduce((s, i) => s + i.dueAmount, 0),
    overdueCount: overdueItems.length,
    overdueTotal: overdueItems.reduce((s, i) => s + i.dueAmount, 0),
    items,
  };
}

function safeFormat(date) {
  try {
    return formatBs(date);
  } catch {
    return null;
  }
}

module.exports = { listPendingDues, OVERDUE_DAYS };
