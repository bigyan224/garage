const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Customer = require('../src/models/Customer');
const Vehicle = require('../src/models/Vehicle');
const ServiceRecord = require('../src/models/ServiceRecord');

test('customer phone is normalized (+977 stripped)', async () => {
  const c = new Customer({ name: 'Ram Bahadur', phone: '+977 981-2345678' });
  await c.validate();
  assert.equal(c.phone, '9812345678');
});

test('customer rejects non-Nepal-mobile phone', async () => {
  const c = new Customer({ name: 'Ram Bahadur', phone: '12345' });
  await assert.rejects(() => c.validate(), /Nepal mobile/);
});

test('customer accepts 96/97/98-prefixed Nepal mobile numbers', async () => {
  for (const phone of ['9612345678', '9741234567', '+977 974-1234567', '9779751234567', '9812345678']) {
    const c = new Customer({ name: 'Ram Bahadur', phone });
    await c.validate();
    assert.match(c.phone, /^9[678]\d{8}$/);
  }
});

test('customer rejects other prefixes and wrong lengths', async () => {
  for (const phone of ['9512345678', '9912345678', '981234567', '98123456789']) {
    const c = new Customer({ name: 'Ram Bahadur', phone });
    await assert.rejects(() => c.validate(), /Nepal mobile/);
  }
});

test('vehicle display plate kept, search key normalized (Devanagari)', async () => {
  const v = new Vehicle({
    registrationNumber: 'बा ५४ प १२३४',
    type: 'motorcycle',
    customer: new mongoose.Types.ObjectId(),
  });
  await v.validate();
  assert.equal(v.registrationNumber, 'बा ५४ प १२३४');
  assert.equal(v.normalizedRegistration, 'BA54PA1234');
});

test('vehicle rejects bad plate and bad type', async () => {
  const badPlate = new Vehicle({
    registrationNumber: 'x',
    type: 'scooter',
    customer: new mongoose.Types.ObjectId(),
  });
  await assert.rejects(() => badPlate.validate());

  const badType = new Vehicle({
    registrationNumber: 'BA1PA1',
    type: 'truck', // not a supported vehicle type
    customer: new mongoose.Types.ObjectId(),
  });
  await assert.rejects(() => badType.validate(), /enum/);

  const car = new Vehicle({
    registrationNumber: 'BAGMATI A AA 1234',
    type: 'car',
    customer: new mongoose.Types.ObjectId(),
  });
  await car.validate();
  assert.equal(car.type, 'car');
});

test('service record total = parts + labour, computed server-side', async () => {
  const r = new ServiceRecord({
    vehicle: new mongoose.Types.ObjectId(),
    serviceDate: new Date(Date.UTC(2026, 11, 10, 12)),
    odometerKm: 15230,
    customerComplaint: 'Brake squeaks',
    workPerformed: 'Replaced brake pads, adjusted chain',
    partsUsed: [
      { name: 'Brake pad set', quantity: 1, unitPrice: 650 },
      { name: 'Engine oil 10W-40', quantity: 1, unitPrice: 800 },
    ],
    labourCharge: 500,
    totalCost: 99999, // client-supplied junk must be overwritten
  });
  await r.validate();
  assert.equal(r.totalCost, 1950);
});

test('serviceDateBS virtual shows BS date', async () => {
  const r = new ServiceRecord({
    vehicle: new mongoose.Types.ObjectId(),
    serviceDate: new Date(Date.UTC(2026, 11, 10, 12)),
  });
  await r.validate();
  assert.equal(r.serviceDateBS.bsString, '24 Mangsir 2083 BS');
  assert.equal(r.serviceDateBS.adString, '10 Dec 2026');
});
