const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');

// Full snapshot for offline-first clients, scoped to one garage.
// Sizes are small-garage scale; a since-timestamp delta endpoint can
// replace this later without changing the mobile merge logic.
const { garageFilter } = require('./scope');

async function getSyncAll(garageId) {
  const base = await garageFilter({ garageId });
  const [customers, vehicles, services, sales, expenses] = await Promise.all([
    Customer.find(base).sort({ name: 1 }).lean(),
    Vehicle.find(base).sort({ createdAt: -1 }).populate('customer').lean(),
    ServiceRecord.find(base).sort({ serviceDate: -1 }).lean(),
    Sale.find(base).sort({ date: -1 }).lean(),
    Expense.find(base).sort({ date: -1 }).lean(),
  ]);
  return { customers, vehicles, services, sales, expenses, syncedAt: new Date().toISOString() };
}

module.exports = { getSyncAll };
