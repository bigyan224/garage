const Garage = require('../models/Garage');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const { planOf, applyPlanAction } = require('./subscriptionService');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dueOf = (r) => Math.max(round2((r.totalCost || 0) - (r.amountPaid || 0)), 0);

// App pings POST /auth/heartbeat every ~30s while foregrounded, so a
// lastSeenAt fresher than this window means the app is open right now.
const ONLINE_WINDOW_MS = 2 * 60 * 1000;

function presenceOf(owner) {
  if (!owner) return null;
  const lastSeenAt = owner.lastSeenAt || null;
  const lastSeenTime = lastSeenAt ? new Date(lastSeenAt).getTime() : NaN;
  return {
    deviceId: owner.deviceId || '',
    deviceName: owner.deviceName || '',
    devicePlatform: owner.devicePlatform || '',
    deviceOsVersion: owner.deviceOsVersion || '',
    appVersion: owner.appVersion || '',
    lastLoginAt: owner.lastLoginAt || null,
    lastSeenAt,
    isOnline: !Number.isNaN(lastSeenTime) && Date.now() - lastSeenTime <= ONLINE_WINDOW_MS,
  };
}

function garageView(garage, owner) {
  const plan = planOf(garage);
  return {
    _id: String(garage._id),
    name: garage.name,
    phone: garage.phone || '',
    address: garage.address || '',
    isDefault: Boolean(garage.isDefault),
    ownerClerkId: garage.ownerClerkId || null,
    owner: owner
      ? {
          _id: String(owner._id),
          clerkId: owner.clerkId,
          name: owner.name || '',
          email: owner.email || '',
          ...presenceOf(owner),
        }
      : null,
    ...plan,
    createdAt: garage.createdAt,
    updatedAt: garage.updatedAt,
  };
}

async function statsForGarage(garageId) {
  const [customers, vehicles, services, sales, expenses] = await Promise.all([
    Customer.countDocuments({ garage: garageId }),
    Vehicle.countDocuments({ garage: garageId }),
    ServiceRecord.find({ garage: garageId }).select('totalCost amountPaid').lean(),
    Sale.find({ garage: garageId }).select('totalCost amountPaid').lean(),
    Expense.find({ garage: garageId }).select('amount').lean(),
  ]);
  const serviceIncome = round2(services.reduce((s, r) => s + (r.totalCost || 0), 0));
  const salesIncome = round2(sales.reduce((s, r) => s + (r.totalCost || 0), 0));
  const expensesTotal = round2(expenses.reduce((s, r) => s + (r.amount || 0), 0));
  const duesOutstanding = round2(
    services.reduce((s, r) => s + dueOf(r), 0) + sales.reduce((s, r) => s + dueOf(r), 0)
  );
  return {
    counts: {
      customers,
      vehicles,
      services: services.length,
      sales: sales.length,
      expenses: expenses.length,
    },
    serviceIncome,
    salesIncome,
    expensesTotal,
    duesOutstanding,
  };
}

// Bulk version of statsForGarage: one grouped aggregation per
// collection for ALL garages (5 queries total instead of 5 per garage).
// The per-garage version made /admin/garages and /admin/overview take
// seconds as garages accumulated (pool-queued N+1 queries).
async function statsForAllGarages() {
  const empty = () => ({
    counts: { customers: 0, vehicles: 0, services: 0, sales: 0, expenses: 0 },
    serviceIncome: 0,
    salesIncome: 0,
    expensesTotal: 0,
    duesOutstanding: 0,
  });
  const moneyGroup = {
    _id: '$garage',
    count: { $sum: 1 },
    total: { $sum: { $ifNull: ['$totalCost', 0] } },
    dues: {
      $sum: {
        $max: [
          { $subtract: [{ $ifNull: ['$totalCost', 0] }, { $ifNull: ['$amountPaid', 0] }] },
          0,
        ],
      },
    },
  };
  const [cust, veh, svc, sales, exp] = await Promise.all([
    Customer.aggregate([{ $group: { _id: '$garage', count: { $sum: 1 } } }]),
    Vehicle.aggregate([{ $group: { _id: '$garage', count: { $sum: 1 } } }]),
    ServiceRecord.aggregate([{ $group: moneyGroup }]),
    Sale.aggregate([{ $group: moneyGroup }]),
    Expense.aggregate([
      { $group: { _id: '$garage', count: { $sum: 1 }, total: { $sum: { $ifNull: ['$amount', 0] } } } },
    ]),
  ]);
  const byGarage = new Map();
  const ensure = (id) => {
    const key = String(id);
    if (!byGarage.has(key)) byGarage.set(key, empty());
    return byGarage.get(key);
  };
  for (const r of cust) ensure(r._id).counts.customers = r.count;
  for (const r of veh) ensure(r._id).counts.vehicles = r.count;
  for (const r of svc) {
    const s = ensure(r._id);
    s.counts.services = r.count;
    s.serviceIncome = round2(r.total || 0);
    s.duesOutstanding = round2(s.duesOutstanding + round2(r.dues || 0));
  }
  for (const r of sales) {
    const s = ensure(r._id);
    s.counts.sales = r.count;
    s.salesIncome = round2(r.total || 0);
    s.duesOutstanding = round2(s.duesOutstanding + round2(r.dues || 0));
  }
  for (const r of exp) {
    const s = ensure(r._id);
    s.counts.expenses = r.count;
    s.expensesTotal = round2(r.total || 0);
  }
  return byGarage;
}

async function listGarages({ q = '', status = 'all' } = {}) {
  const docs = await Garage.find({}).sort({ createdAt: -1 }).lean();
  const owners = docs.length
    ? await User.find({ garageId: { $in: docs.map((d) => d._id) } }).lean()
    : [];
  const ownerByGarage = new Map(owners.map((u) => [String(u.garageId), u]));
  const ownerByClerk = new Map(owners.map((u) => [u.clerkId, u]));
  const statsByGarage = docs.length ? await statsForAllGarages() : new Map();
  const emptyStats = {
    counts: { customers: 0, vehicles: 0, services: 0, sales: 0, expenses: 0 },
    serviceIncome: 0, salesIncome: 0, expensesTotal: 0, duesOutstanding: 0,
  };

  let rows = docs.map((g) => {
    const owner =
      ownerByGarage.get(String(g._id)) ||
      (g.ownerClerkId ? ownerByClerk.get(g.ownerClerkId) : null);
    return { ...garageView(g, owner), stats: statsByGarage.get(String(g._id)) || emptyStats };
  });

  const needle = String(q || '').trim().toLowerCase();
  if (needle) {
    rows = rows.filter((r) =>
      [r.name, r.owner?.name, r.owner?.email, r.ownerClerkId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(needle))
    );
  }
  if (status && status !== 'all') {
    rows = rows.filter((r) => {
      if (status === 'suspended') return r.suspended;
      if (status === 'trial') return r.plan === 'trial' && !r.suspended;
      if (status === 'active') return r.plan === 'active' && !r.suspended;
      if (status === 'expired') return r.plan === 'expired' && !r.suspended;
      return true;
    });
  }
  return rows;
}

async function getGarageDetail(id) {
  const garage = await Garage.findById(id).lean();
  if (!garage) throw new ApiError(404, 'Garage not found');
  const owner =
    (await User.findOne({ garageId: garage._id }).lean()) ||
    (garage.ownerClerkId ? await User.findOne({ clerkId: garage.ownerClerkId }).lean() : null);

  const [stats, recentVehicles, recentServices, recentSales, recentExpenses] = await Promise.all([
    statsForGarage(garage._id),
    Vehicle.find({ garage: garage._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('registrationNumber type make model createdAt customer')
      .populate('customer', 'name phone')
      .lean(),
    ServiceRecord.find({ garage: garage._id })
      .sort({ serviceDate: -1 })
      .limit(10)
      .select('serviceDate totalCost amountPaid status vehicle')
      .populate('vehicle', 'registrationNumber type')
      .lean(),
    Sale.find({ garage: garage._id })
      .sort({ date: -1 })
      .limit(10)
      .select('itemName quantity unitPrice totalCost amountPaid date customerName')
      .lean(),
    Expense.find({ garage: garage._id })
      .sort({ date: -1 })
      .limit(10)
      .select('title category amount date')
      .lean(),
  ]);

  return {
    garage: { ...garageView(garage, owner), stats },
    recentVehicles,
    recentServices: recentServices.map((r) => ({ ...r, dueAmount: dueOf(r) })),
    recentSales: recentSales.map((r) => ({ ...r, dueAmount: dueOf(r) })),
    recentExpenses,
  };
}

async function updateGaragePlan(id, action, days, endsAt) {
  const garage = await Garage.findById(id);
  if (!garage) throw new ApiError(404, 'Garage not found');
  const patch = applyPlanAction(garage, action, days, new Date(), endsAt);
  const updated = await Garage.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
  const owner =
    (await User.findOne({ garageId: updated._id }).lean()) ||
    (updated.ownerClerkId ? await User.findOne({ clerkId: updated.ownerClerkId }).lean() : null);
  return garageView(updated, owner);
}

// ---------- overview / renewals / analytics ----------

async function overview() {
  const docs = await Garage.find({}).sort({ createdAt: -1 }).lean();
  const owners = docs.length
    ? await User.find({ garageId: { $in: docs.map((d) => d._id) } }).lean()
    : [];
  const ownerByGarage = new Map(owners.map((u) => [String(u.garageId), u]));
  const ownerByClerk = new Map(owners.map((u) => [u.clerkId, u]));

  let trial = 0;
  let active = 0;
  let expired = 0;
  let suspended = 0;
  const totals = {
    customers: 0, vehicles: 0, services: 0, sales: 0, expenses: 0,
    serviceIncome: 0, salesIncome: 0, expensesTotal: 0, duesOutstanding: 0,
  };
  const statsByGarage = docs.length ? await statsForAllGarages() : new Map();
  const emptyStats = {
    counts: { customers: 0, vehicles: 0, services: 0, sales: 0, expenses: 0 },
    serviceIncome: 0, salesIncome: 0, expensesTotal: 0, duesOutstanding: 0,
  };
  const views = [];
  for (const g of docs) {
    const owner = ownerByGarage.get(String(g._id)) || (g.ownerClerkId ? ownerByClerk.get(g.ownerClerkId) : null);
    const view = garageView(g, owner);
    views.push(view);
    if (view.suspended) suspended += 1;
    else if (view.plan === 'trial') trial += 1;
    else if (view.plan === 'active') active += 1;
    else expired += 1;
    const s = statsByGarage.get(String(g._id)) || emptyStats;
    totals.customers += s.counts.customers;
    totals.vehicles += s.counts.vehicles;
    totals.services += s.counts.services;
    totals.sales += s.counts.sales;
    totals.expenses += s.counts.expenses;
    totals.serviceIncome = round2(totals.serviceIncome + s.serviceIncome);
    totals.salesIncome = round2(totals.salesIncome + s.salesIncome);
    totals.expensesTotal = round2(totals.expensesTotal + s.expensesTotal);
    totals.duesOutstanding = round2(totals.duesOutstanding + s.duesOutstanding);
  }

  const now = Date.now();
  const expiringSoon = views
    .filter((v) => v.planEndsAt && !v.suspended)
    .map((v) => ({ ...v, _ends: new Date(v.planEndsAt).getTime() }))
    .filter((v) => v._ends >= now && v._ends <= now + 7 * 86400000)
    .sort((a, b) => a._ends - b._ends)
    .slice(0, 10)
    .map(({ _ends, ...v }) => v);

  return {
    garages: docs.length,
    trial, active, expired, suspended,
    locked: expired + suspended,
    totals,
    expiringSoon,
    recentGarages: views.slice(0, 5),
  };
}

async function renewalsDue(withinDays = 14) {
  const n = Math.min(Math.max(Number(withinDays) || 14, 0), 365);
  const cutoff = Date.now() + n * 86400000;
  const docs = await Garage.find({}).lean();
  const owners = docs.length
    ? await User.find({ garageId: { $in: docs.map((d) => d._id) } }).lean()
    : [];
  const ownerByGarage = new Map(owners.map((u) => [String(u.garageId), u]));
  const ownerByClerk = new Map(owners.map((u) => [u.clerkId, u]));
  const rows = docs
    .map((g) => garageView(g, ownerByGarage.get(String(g._id)) || (g.ownerClerkId ? ownerByClerk.get(g.ownerClerkId) : null)))
    .filter((v) => v.suspended || !v.planEndsAt || new Date(v.planEndsAt).getTime() <= cutoff)
    .sort((a, b) => {
      if (a.suspended !== b.suspended) return a.suspended ? -1 : 1;
      const ea = a.planEndsAt ? new Date(a.planEndsAt).getTime() : Infinity;
      const eb = b.planEndsAt ? new Date(b.planEndsAt).getTime() : Infinity;
      return ea - eb;
    });
  return rows;
}

async function dailyTrend({ days = 14, garageId } = {}) {
  const n = Math.min(Math.max(Number(days) || 14, 1), 90);
  const filter = garageId ? { garage: garageId } : {};
  const now = Date.now();
  const windows = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    windows.push({
      start: new Date(now - (i + 1) * 86400000),
      end: new Date(now - i * 86400000),
    });
  }
  // All day-windows in parallel (was a serial loop of 3 aggregates per
  // day — the chart request took seconds even on a warm backend).
  const out = await Promise.all(
    windows.map(async ({ start, end }) => {
    const [services, sales, expenses] = await Promise.all([
      ServiceRecord.aggregate([
        { $match: { ...filter, serviceDate: { $gte: start, $lt: end } } },
        { $group: { _id: null, total: { $sum: '$totalCost' }, count: { $sum: 1 } } },
      ]),
      Sale.aggregate([
        { $match: { ...filter, date: { $gte: start, $lt: end } } },
        { $group: { _id: null, total: { $sum: '$totalCost' }, count: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { ...filter, date: { $gte: start, $lt: end } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
    ]);
    const svc = services[0] || { total: 0, count: 0 };
    const sal = sales[0] || { total: 0, count: 0 };
    const exp = expenses[0] || { total: 0, count: 0 };
    return {
      date: start.toISOString().slice(0, 10),
      income: round2(svc.total + sal.total),
      serviceIncome: round2(svc.total),
      salesIncome: round2(sal.total),
      expenses: round2(exp.total),
      services: svc.count,
      sales: sal.count,
      expenseCount: exp.count,
    };
    })
  );
  return out;
}

// ---------- per-garage records (paginated, searchable) ----------

const RECORD_MODELS = {
  vehicles: {
    model: Vehicle, dateField: 'createdAt',
    fields: 'registrationNumber type make model color year createdAt customer',
    populate: ['customer', 'name phone'],
    search: (q) => ({ registrationNumber: { $regex: q, $options: 'i' } }),
  },
  services: {
    model: ServiceRecord, dateField: 'serviceDate',
    fields: 'serviceDate totalCost amountPaid status vehicle',
    populate: ['vehicle', 'registrationNumber type'],
    search: (q) => ({ status: q }),
  },
  sales: {
    model: Sale, dateField: 'date',
    fields: 'itemName quantity unitPrice totalCost amountPaid date customerName customerPhone',
    populate: null,
    search: (q) => ({ $or: [{ itemName: { $regex: q, $options: 'i' } }, { customerName: { $regex: q, $options: 'i' } }] }),
  },
  expenses: {
    model: Expense, dateField: 'date',
    fields: 'title category amount date notes',
    populate: null,
    search: (q) => ({ $or: [{ title: { $regex: q, $options: 'i' } }, { category: { $regex: q, $options: 'i' } }] }),
  },
  customers: {
    model: Customer, dateField: 'createdAt',
    fields: 'name phone address notes createdAt',
    populate: null,
    search: (q) => ({ $or: [{ name: { $regex: q, $options: 'i' } }, { phone: { $regex: q, $options: 'i' } }] }),
  },
};

async function listRecords(garageId, type, { q = '', page = 1, limit = 20 } = {}) {
  const cfg = RECORD_MODELS[type];
  if (!cfg) throw new ApiError(400, 'Unknown record type');
  const garage = await Garage.findById(garageId).select('_id').lean();
  if (!garage) throw new ApiError(404, 'Garage not found');
  const lim = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const pg = Math.max(Number(page) || 1, 1);
  const where = { garage: garageId };
  const needle = String(q || '').trim();
  if (needle) Object.assign(where, cfg.search(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const total = await cfg.model.countDocuments(where);
  let query = cfg.model.find(where).sort({ [cfg.dateField]: -1 }).skip((pg - 1) * lim).limit(lim).select(cfg.fields);
  if (cfg.populate) query = query.populate(cfg.populate[0], cfg.populate[1]);
  const items = await query.lean();
  return {
    type,
    items: type === 'services' || type === 'sales' ? items.map((r) => ({ ...r, dueAmount: dueOf(r) })) : items,
    total,
    page: pg,
    pages: Math.max(Math.ceil(total / lim), 1),
  };
}

// ---------- garage info / delete ----------

async function updateGarageInfo(id, { name, phone, address } = {}) {
  const patch = {};
  if (name !== undefined) {
    const clean = String(name || '').trim();
    if (clean.length < 2) throw new ApiError(400, 'Garage name must be at least 2 characters');
    patch.name = clean;
  }
  if (phone !== undefined) patch.phone = String(phone || '').trim();
  if (address !== undefined) patch.address = String(address || '').trim();
  const updated = await Garage.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
  if (!updated) throw new ApiError(404, 'Garage not found');
  const owner =
    (await User.findOne({ garageId: updated._id }).lean()) ||
    (updated.ownerClerkId ? await User.findOne({ clerkId: updated.ownerClerkId }).lean() : null);
  return garageView(updated, owner);
}

async function deleteGarage(id) {
  const garage = await Garage.findById(id).lean();
  if (!garage) throw new ApiError(404, 'Garage not found');
  const [customers, vehicles, services, sales, expenses, payments] = await Promise.all([
    Customer.deleteMany({ garage: id }),
    Vehicle.deleteMany({ garage: id }),
    ServiceRecord.deleteMany({ garage: id }),
    Sale.deleteMany({ garage: id }),
    Expense.deleteMany({ garage: id }),
    Payment.deleteMany({ garage: id }),
  ]);
  await User.deleteMany({ garageId: id });
  await Garage.deleteOne({ _id: id });
  return {
    deleted: String(id),
    name: garage.name,
    counts: {
      customers: customers.deletedCount,
      vehicles: vehicles.deletedCount,
      services: services.deletedCount,
      sales: sales.deletedCount,
      expenses: expenses.deletedCount,
      payments: payments.deletedCount,
    },
  };
}

// ---------- payments ledger ----------

async function listPayments({ garageId, limit = 50 } = {}) {
  const where = garageId ? { garage: garageId } : {};
  return Payment.find(where)
    .sort({ paidAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 200))
    .populate('garage', 'name')
    .lean();
}

async function recordPayment(garageId, { amount, days = 30, method = 'Cash', note = '', paidAt, extendPlan = true } = {}) {
  const garage = await Garage.findById(garageId);
  if (!garage) throw new ApiError(404, 'Garage not found');
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) throw new ApiError(400, 'Amount must be greater than zero');
  const daysApplied = extendPlan ? Math.min(Math.max(Math.floor(Number(days) || 30), 1), 3650) : 0;
  const payment = await Payment.create({
    garage: garageId,
    amount: round2(amt),
    daysApplied,
    method: String(method || 'Cash').trim().slice(0, 40),
    note: String(note || '').trim().slice(0, 300),
    paidAt: paidAt ? new Date(paidAt) : new Date(),
    createdBy: 'admin',
  });
  if (daysApplied > 0) {
    const patch = applyPlanAction(garage, 'extend', daysApplied);
    await Garage.updateOne({ _id: garageId }, { $set: patch });
  }
  return payment.toJSON();
}

async function deletePayment(id) {
  const deleted = await Payment.findByIdAndDelete(id).lean();
  if (!deleted) throw new ApiError(404, 'Payment not found');
  return { deleted: String(id) };
}

module.exports = {
  listGarages, getGarageDetail, updateGaragePlan, garageView,
  overview, renewalsDue, dailyTrend, listRecords,
  updateGarageInfo, deleteGarage,
  listPayments, recordPayment, deletePayment,
};
