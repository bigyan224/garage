// Full reset: deletes every garage and all shop data, then recreates a
// SINGLE default garage (empty). Run: npm run reset
// Refuses in production unless ALLOW_RESET=1 (it wipes everything).
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const Garage = require('../src/models/Garage');
const Customer = require('../src/models/Customer');
const Vehicle = require('../src/models/Vehicle');
const ServiceRecord = require('../src/models/ServiceRecord');
const Sale = require('../src/models/Sale');
const Expense = require('../src/models/Expense');
const User = require('../src/models/User');
const { ensureDefaultGarage } = require('../src/services/garageService');

(async () => {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_RESET !== '1') {
    console.error('Refusing full reset in production without ALLOW_RESET=1');
    process.exit(1);
  }
  try {
    await connectDB(process.env.MONGO_URI);
    const [c1, c2, c3, c4, c5] = await Promise.all([
      ServiceRecord.deleteMany({}),
      Vehicle.deleteMany({}),
      Customer.deleteMany({}),
      Sale.deleteMany({}),
      Expense.deleteMany({}),
    ]);
    const users = await User.deleteMany({});
    const garages = await Garage.deleteMany({});
    const def = await ensureDefaultGarage();
    console.log(
      `Reset done. Deleted services=${c1.deletedCount} vehicles=${c2.deletedCount} customers=${c3.deletedCount} sales=${c4.deletedCount} expenses=${c5.deletedCount} users=${users.deletedCount} garages=${garages.deletedCount}. New default garage: ${def.name} (${def._id})`
    );
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Reset failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
})();
