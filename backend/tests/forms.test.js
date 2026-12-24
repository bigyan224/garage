// Form-semantics model checks (no DB): name-only service parts with an
// explicit total amount, legacy priced parts, and optional sale items.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const ServiceRecord = require('../src/models/ServiceRecord');
const Sale = require('../src/models/Sale');
const vehicleId = new mongoose.Types.ObjectId();

test('service with name-only parts uses the explicit total amount', async () => {
  const rec = new ServiceRecord({
    vehicle: vehicleId,
    serviceDate: new Date(),
    partsUsed: [
      { name: 'Engine oil', quantity: 1, unitPrice: 0 },
      { name: 'Brake pad set', quantity: 1, unitPrice: 0 },
    ],
    labourCharge: 0,
    totalAmount: 2500,
    amountPaid: 2500,
  });
  await rec.validate();
  assert.equal(rec.totalCost, 2500);
});

test('legacy priced parts + labour still compute the total', async () => {
  const rec = new ServiceRecord({
    vehicle: vehicleId,
    serviceDate: new Date(),
    partsUsed: [{ name: 'Engine oil', quantity: 2, unitPrice: 500 }],
    labourCharge: 300,
    amountPaid: 1300,
  });
  await rec.validate();
  assert.equal(rec.totalCost, 1300);
});

test('quick sale without an item name is valid and defaults paid in full', async () => {
  const sale = new Sale({ unitPrice: 800 });
  await sale.validate();
  assert.equal(sale.itemName, '');
  assert.equal(sale.totalCost, 800);
  assert.equal(sale.amountPaid, 800);
});
