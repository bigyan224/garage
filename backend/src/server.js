require('dotenv').config();
const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const { ensureDefaultGarage } = require('./services/garageService');
const Customer = require('./models/Customer');
const Vehicle = require('./models/Vehicle');
const ServiceRecord = require('./models/ServiceRecord');
const Sale = require('./models/Sale');
const Expense = require('./models/Expense');

// Stamp pre-multi-garage records (no garage field) onto the default garage.
async function backfillLegacyRecords() {
  const def = await ensureDefaultGarage();
  const filter = { garage: { $exists: false } };
  await Promise.all([
    Customer.updateMany(filter, { $set: { garage: def._id } }),
    Vehicle.updateMany(filter, { $set: { garage: def._id } }),
    ServiceRecord.updateMany(filter, { $set: { garage: def._id } }),
    Sale.updateMany(filter, { $set: { garage: def._id } }),
    Expense.updateMany(filter, { $set: { garage: def._id } }),
  ]);
  console.log(`Default garage ready: ${def.name} (${def._id})`);
}

connectDB(config.mongoUri)
  .then(backfillLegacyRecords)
  .then(() => {
    app.listen(config.port, () => {
      console.log(`Garage backend listening on port ${config.port} (${config.env})`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
