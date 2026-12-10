// Demo seed data: npm run seed
// Idempotent - safe to run repeatedly (find-or-create by phone / plate /
// vehicle+date+odometer). Refuses to run when NODE_ENV=production.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const Customer = require('../src/models/Customer');
const Vehicle = require('../src/models/Vehicle');
const ServiceRecord = require('../src/models/ServiceRecord');
const { normalizePlate } = require('../src/utils/normalizePlate');
const { findOrCreateByPhone } = require('../src/services/customerService');

const DEMO = [
  {
    customer: { name: 'Sita Sharma', phone: '9812345678', address: 'Pokhara, Lakeside' },
    vehicle: {
      registrationNumber: 'बा ५४ प १२३४', // old Devanagari zonal plate
      type: 'motorcycle',
      make: 'Honda',
      model: 'XR 150L',
      color: 'Red',
      year: 2021,
    },
    services: [
      {
        serviceDate: '2025-08-10',
        odometerKm: 8450,
        customerComplaint: 'Chain noise',
        workPerformed: 'Chain adjusted and lubricated',
        partsUsed: [],
        labourCharge: 500,
      },
      {
        serviceDate: '2026-11-02',
        odometerKm: 12300,
        customerComplaint: 'Engine oil due, pickup slow',
        workPerformed: 'Engine oil and air filter replaced',
        partsUsed: [
          { name: 'Engine oil 10W-40', quantity: 1, unitPrice: 850 },
          { name: 'Air filter', quantity: 1, unitPrice: 450 },
        ],
        labourCharge: 600,
      },
    ],
  },
  {
    customer: { name: 'Ramesh KC', phone: '9851034567', address: 'Kathmandu, Baneshwor' },
    vehicle: {
      registrationNumber: 'BAGMATI A AA 2024', // new embossed provincial plate
      type: 'scooter',
      make: 'TVS',
      model: 'NTORQ 125',
      color: 'Blue',
      year: 2023,
    },
    services: [
      {
        serviceDate: '2026-01-15',
        odometerKm: 5600,
        customerComplaint: 'Brake squeaks',
        workPerformed: 'Brake pads replaced, brake adjusted',
        partsUsed: [{ name: 'Brake pad set', quantity: 1, unitPrice: 800 }],
        labourCharge: 400,
      },
      {
        serviceDate: '2026-09-20',
        odometerKm: 9800,
        customerComplaint: 'Starting problem in morning',
        workPerformed: 'Battery terminals cleaned, spark plug checked',
        partsUsed: [{ name: 'Spark plug', quantity: 1, unitPrice: 350 }],
        labourCharge: 300,
      },
    ],
  },
  {
    customer: { name: 'Anish Tamang', phone: '9803456789', address: 'Bhaktapur, Suryabinayak' },
    vehicle: {
      registrationNumber: 'ग २२ प ४५६७', // Gandaki old zonal plate (GA 22 PA 4567)
      type: 'motorcycle',
      make: 'Bajaj',
      model: 'Pulsar 150',
      color: 'Black',
      year: 2019,
    },
    services: [
      {
        serviceDate: '2025-12-05',
        odometerKm: 21400,
        customerComplaint: 'Clutch slipping',
        workPerformed: 'Clutch plate replaced',
        partsUsed: [{ name: 'Clutch plate set', quantity: 1, unitPrice: 2400 }],
        labourCharge: 1500,
      },
      {
        serviceDate: '2026-06-18',
        odometerKm: 24800,
        customerComplaint: 'Rear tyre puncture every week',
        workPerformed: 'Rear tyre and tube replaced',
        partsUsed: [
          { name: 'Rear tyre 100/90-17', quantity: 1, unitPrice: 3200 },
          { name: 'Tube', quantity: 1, unitPrice: 450 },
        ],
        labourCharge: 500,
      },
    ],
  },
];

async function seed() {
  let vehiclesCreated = 0;
  let recordsCreated = 0;

  for (const item of DEMO) {
    const { customer } = await findOrCreateByPhone(item.customer);
    const normalized = normalizePlate(item.vehicle.registrationNumber);

    let vehicle = await Vehicle.findOne({ normalizedRegistration: normalized });
    if (!vehicle) {
      vehicle = await Vehicle.create({ ...item.vehicle, customer: customer._id });
      vehiclesCreated += 1;
    }

    for (const svc of item.services) {
      const exists = await ServiceRecord.findOne({
        vehicle: vehicle._id,
        serviceDate: new Date(svc.serviceDate),
        odometerKm: svc.odometerKm,
      });
      if (!exists) {
        await ServiceRecord.create({ ...svc, vehicle: vehicle._id });
        recordsCreated += 1;
      }
    }
    console.log(
      `Vehicle ${vehicle.registrationNumber} (${vehicle.type}) — owner ${customer.name}, ${customer.phone}`
    );
  }

  console.log(
    `Seed done: ${vehiclesCreated} vehicle(s) created, ${recordsCreated} service record(s) created.`
  );
}

(async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to seed demo data in production.');
    process.exit(1);
  }
  try {
    await connectDB(process.env.MONGO_URI);
    await seed();
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
})();
