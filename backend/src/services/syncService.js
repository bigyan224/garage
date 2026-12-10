const Customer = require('../models/Customer');
const Vehicle = require('../models/Vehicle');
const ServiceRecord = require('../models/ServiceRecord');
const Sale = require('../models/Sale');
const Expense = require('../models/Expense');

// Full snapshot for offline-first clients. Sizes are small-garage scale;
// a since-timestamp delta endpoint can replace this later without changing
// the mobile merge logic.
async function getSyncAll() {
  const [customers, vehicles, services, sales, expenses] = await Promise.all([
    Customer.find().sort({ name: 1 }).lean(),
    Vehicle.find().sort({ createdAt: -1 }).populate('customer').lean(),
    ServiceRecord.find().sort({ serviceDate: -1 }).lean(),
    Sale.find().sort({ date: -1 }).lean(),
    Expense.find().sort({ date: -1 }).lean(),
  ]);
  return { customers, vehicles, services, sales, expenses, syncedAt: new Date().toISOString() };
}

module.exports = { getSyncAll };
