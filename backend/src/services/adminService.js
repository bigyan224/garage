const Garage = require('../models/Garage');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');
const ApiError = require('../utils/ApiError');
const { planOf, applyPlanAction } = require('./subscriptionService');

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dueOf = (r) => Math.max(round2((r.totalCost || 0) - (r.amountPaid || 0)), 0);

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
      ? { _id: String(owner._id), clerkId: owner.clerkId, name: owner.name || '', email: owner.email || '' }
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

async function listGarages({ q = '', status = 'all' } = {}) {
  const docs = await Garage.find({}).sort({ createdAt: -1 }).lean();
  const owners = docs.length
    ? await User.find({ garageId: { $in: docs.map((d) => d._id) } }).lean()
    : [];
  const ownerByGarage = new Map(owners.map((u) => [String(u.garageId), u]));
  const ownerByClerk = new Map(owners.map((u) => [u.clerkId, u]));

  let rows = await Promise.all(
    docs.map(async (g) => {
      const owner =
        ownerByGarage.get(String(g._id)) ||
        (g.ownerClerkId ? ownerByClerk.get(g.ownerClerkId) : null);
      return { ...garageView(g, owner), stats: await statsForGarage(g._id) };
    })
  );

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

async function updateGaragePlan(id, action, days) {
  const garage = await Garage.findById(id);
  if (!garage) throw new ApiError(404, 'Garage not found');
  const patch = applyPlanAction(garage, action, days);
  const updated = await Garage.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
  const owner =
    (await User.findOne({ garageId: updated._id }).lean()) ||
    (updated.ownerClerkId ? await User.findOne({ clerkId: updated.ownerClerkId }).lean() : null);
  return garageView(updated, owner);
}

module.exports = { listGarages, getGarageDetail, updateGaragePlan, garageView };
