// Integration tests against the real Atlas database (backend/.env).
// Uses clearly-marked test data and deletes everything it creates.
// Skipped automatically when MONGO_URI is not set.
process.env.ALLOW_HEADER_TENANT = '1'; // dev/test header-tenant escape hatch
require('dotenv').config();
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const Customer = require('../src/models/Customer');
const Vehicle = require('../src/models/Vehicle');
const ServiceRecord = require('../src/models/ServiceRecord');
const Sale = require('../src/models/Sale');
const Expense = require('../src/models/Expense');

const hasDb = Boolean(process.env.MONGO_URI);
const skipOpts = hasDb ? {} : { skip: 'MONGO_URI not set' };

let server;
let base;
let customerId;
let vehicleId;
let inlineCustomerId;
let inlineVehicleId;
const createdVehicleIds = [];
const createdSaleIds = [];
const createdExpenseIds = [];

async function req(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  if (!hasDb) return;
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  // Safety sweep in case a previous run died before cleanup.
  await Vehicle.deleteMany({ normalizedRegistration: { $in: ['BA99PA9999', 'BAGMATIAZZ9999'] } });
  await Customer.deleteMany({ phone: { $in: ['9800000001', '9800000002'] } });
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (!hasDb) return;
  await ServiceRecord.deleteMany({ vehicle: { $in: createdVehicleIds } });
  await Vehicle.deleteMany({ _id: { $in: createdVehicleIds } });
  await Customer.deleteMany({ _id: { $in: [customerId, inlineCustomerId].filter(Boolean) } });
  await Sale.deleteMany({ _id: { $in: createdSaleIds } });
  await Expense.deleteMany({ _id: { $in: createdExpenseIds } });
  if (server) server.close();
  await mongoose.disconnect();
});

test('create customer, then same phone reuses existing', skipOpts, async () => {
  const first = await req('POST', '/api/v1/customers', {
    name: 'Stage3 Test Customer',
    phone: '+977 9800000001',
  });
  assert.equal(first.status, 201);
  assert.equal(first.body.data.customer.phone, '9800000001');
  customerId = first.body.data.customer._id;

  const second = await req('POST', '/api/v1/customers', {
    name: 'Stage3 Test Customer',
    phone: '9800000001',
  });
  assert.equal(second.status, 200);
  assert.equal(second.body.data.customer._id, customerId);
  assert.equal(second.body.data.created, false);
});

test('register vehicle with Devanagari plate', skipOpts, async () => {
  const res = await req('POST', '/api/v1/vehicles', {
    registrationNumber: 'बा ९९ प ९९९९',
    type: 'motorcycle',
    make: 'Honda',
    model: 'XR 150',
    customerId,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.vehicle.normalizedRegistration, 'BA99PA9999');
  assert.equal(res.body.data.vehicle.registrationNumber, 'बा ९९ प ९९९९');
  vehicleId = res.body.data.vehicle._id;
  createdVehicleIds.push(vehicleId);
});

test('duplicate plate (different formatting) is 409', skipOpts, async () => {
  const res = await req('POST', '/api/v1/vehicles', {
    registrationNumber: 'BA-99-PA-9999',
    type: 'motorcycle',
    customerId,
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.success, false);
});

test('flexible search finds the vehicle in Latin and Devanagari', skipOpts, async () => {
  const latin = await req('GET', '/api/v1/vehicles?q=ba99pa9999');
  assert.equal(latin.status, 200);
  assert.equal(latin.body.data.vehicles.length, 1);
  assert.equal(latin.body.data.vehicles[0]._id, vehicleId);

  const dev = await req('GET', `/api/v1/vehicles?q=${encodeURIComponent('बा ९९ प ९९९९')}`);
  assert.equal(dev.body.data.vehicles.length, 1);
  assert.equal(dev.body.data.vehicles[0]._id, vehicleId);
});

test('vehicle profile includes customer', skipOpts, async () => {
  const res = await req('GET', `/api/v1/vehicles/${vehicleId}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.vehicle.customer.name, 'Stage3 Test Customer');
});

test('add service record: total computed, BS date shown', skipOpts, async () => {
  const res = await req('POST', `/api/v1/vehicles/${vehicleId}/service-records`, {
    serviceDate: '2026-12-10',
    odometerKm: 12000,
    customerComplaint: 'Brake squeaks',
    workPerformed: 'Replaced brake pads',
    partsUsed: [{ name: 'Brake pad set', quantity: 1, unitPrice: 800 }],
    labourCharge: 400,
    totalCost: 55555, // must be ignored/overwritten
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.serviceRecord.totalCost, 1200);
  assert.equal(res.body.data.serviceRecord.serviceDateBS.bsString, '24 Mangsir 2083 BS');

  const list = await req('GET', `/api/v1/vehicles/${vehicleId}/service-records`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.serviceRecords.length, 1);
});

test('register vehicle with inline customer (new embossed plate)', skipOpts, async () => {
  const res = await req('POST', '/api/v1/vehicles', {
    registrationNumber: 'BAGMATI A ZZ 9999',
    type: 'scooter',
    customer: { name: 'Inline Stage3', phone: '9800000002' },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  inlineVehicleId = res.body.data.vehicle._id;
  inlineCustomerId = res.body.data.vehicle.customer._id;
  createdVehicleIds.push(inlineVehicleId);
});

test('error mapping: bad id 400, missing vehicle 404, invalid record 400', skipOpts, async () => {
  const badId = await req('GET', '/api/v1/vehicles/not-an-id');
  assert.equal(badId.status, 400);

  const missing = await req('GET', `/api/v1/vehicles/${new mongoose.Types.ObjectId()}`);
  assert.equal(missing.status, 404);

  const invalid = await req('POST', `/api/v1/vehicles/${vehicleId}/service-records`, {
    labourCharge: -100,
  });
  assert.equal(invalid.status, 400);
});

test('recent services across vehicles with vehicle populated', skipOpts, async () => {
  const res = await req('GET', '/api/v1/service-records/recent?limit=5');
  assert.equal(res.status, 200);
  const records = res.body.data.serviceRecords;
  assert.ok(Array.isArray(records) && records.length > 0);
  // the record created earlier in this file should be among recent ones
  const ours = records.find((r) => r.vehicle && r.vehicle._id === vehicleId);
  assert.ok(ours, 'expected our test record in recent list');
  assert.equal(ours.totalCost, 1200);
  assert.ok(ours.vehicle.registrationNumber);
});

test('dashboard stats returns counts and BS today', skipOpts, async () => {
  const res = await req('GET', '/api/v1/stats/dashboard');
  assert.equal(res.status, 200);
  const s = res.body.data;
  for (const k of ['vehicles', 'customers', 'services', 'servicesToday']) {
    assert.equal(typeof s[k], 'number', k);
  }
  assert.ok(s.todayBS.bsString.endsWith(' BS'));
});

test('patch service record: payment, then completed + fully paid', skipOpts, async () => {
  const list = await req('GET', `/api/v1/vehicles/${vehicleId}/service-records`);
  const rec = list.body.data.serviceRecords[0];

  const partial = await req('PATCH', `/api/v1/vehicles/${vehicleId}/service-records/${rec._id}`, {
    amountPaid: 500,
  });
  assert.equal(partial.status, 200, JSON.stringify(partial.body));
  assert.equal(partial.body.data.serviceRecord.paymentStatus, 'partial');
  assert.equal(partial.body.data.serviceRecord.dueAmount, 700);

  const done = await req('PATCH', `/api/v1/vehicles/${vehicleId}/service-records/${rec._id}`, {
    amountPaid: 1200,
    status: 'completed',
  });
  assert.equal(done.body.data.serviceRecord.status, 'completed');
  assert.equal(done.body.data.serviceRecord.paymentStatus, 'paid');
  assert.equal(done.body.data.serviceRecord.dueAmount, 0);
});

test('quick sale defaults to paid in full; expense created', skipOpts, async () => {
  const sale = await req('POST', '/api/v1/sales', {
    itemName: 'Stage3 Test Helmet',
    quantity: 2,
    unitPrice: 1500,
  });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  assert.equal(sale.body.data.sale.totalCost, 3000);
  assert.equal(sale.body.data.sale.paymentStatus, 'paid');
  createdSaleIds.push(sale.body.data.sale._id);

  const expense = await req('POST', '/api/v1/expenses', {
    title: 'Stage3 Test Fuel',
    category: 'Fuel',
    amount: 700,
  });
  assert.equal(expense.status, 201, JSON.stringify(expense.body));
  createdExpenseIds.push(expense.body.data.expense._id);
});

test('home data: transactions, reminders, active, extended stats', skipOpts, async () => {
  const tx = await req('GET', '/api/v1/transactions/recent?limit=10');
  assert.equal(tx.status, 200);
  const types = tx.body.data.transactions.map((t) => t.type);
  assert.ok(types.includes('service'));
  assert.ok(types.includes('sale'));
  assert.ok(types.includes('expense'));

  const reminders = await req('GET', '/api/v1/reminders/upcoming');
  assert.equal(reminders.status, 200);
  assert.ok(Array.isArray(reminders.body.data.reminders));
  for (const r of reminders.body.data.reminders) {
    assert.ok(r.dueDate && r.vehicle && r.vehicle.registrationNumber);
    assert.ok(r.daysRemaining <= 30);
  }

  const active = await req('GET', '/api/v1/service-records/active?limit=5');
  assert.equal(active.status, 200);
  for (const r of active.body.data.serviceRecords) {
    assert.equal(r.status, 'in-progress');
  }

  const stats = await req('GET', '/api/v1/stats/dashboard');
  const s = stats.body.data;
  assert.ok(s.moneyReceivedToday >= 3000, 'today sale paid in full counts as received');
  assert.ok(s.expensesToday >= 700);
  assert.equal(typeof s.pendingDues, 'number');
  assert.equal(typeof s.salesToday, 'number');
});

test('vehicles: search by customer name and phone, type filter', skipOpts, async () => {
  const byName = await req('GET', `/api/v1/vehicles?q=${encodeURIComponent('Stage3 Test')}`);
  assert.equal(byName.status, 200);
  assert.ok(byName.body.data.vehicles.some((v) => v._id === vehicleId));

  const byPhone = await req('GET', '/api/v1/vehicles?q=9800000001');
  assert.ok(byPhone.body.data.vehicles.some((v) => v._id === vehicleId));

  const scooters = await req('GET', '/api/v1/vehicles?type=scooter');
  assert.ok(scooters.body.data.vehicles.length > 0);
  for (const v of scooters.body.data.vehicles) assert.equal(v.type, 'scooter');

  const motos = await req('GET', '/api/v1/vehicles?type=motorcycle');
  for (const v of motos.body.data.vehicles) assert.equal(v.type, 'motorcycle');
});

test('edit customer and vehicle info, with duplicate guards', skipOpts, async () => {
  const other = await req('POST', '/api/v1/customers', {
    name: 'Edit Guard Customer',
    phone: '9800000003',
  });
  assert.equal(other.status, 201, JSON.stringify(other.body));
  const otherCustomerId = other.body.data.customer._id;

  try {
    const duplicatePhone = await req('PATCH', `/api/v1/customers/${customerId}`, {
      phone: '9800000003',
    });
    assert.equal(duplicatePhone.status, 409);

    const updatedCustomer = await req('PATCH', `/api/v1/customers/${customerId}`, {
      name: 'Stage3 Edited Customer',
      phone: '+977 974-0000001',
      address: 'Pokhara',
      notes: 'Edited in test',
    });
    assert.equal(updatedCustomer.status, 200, JSON.stringify(updatedCustomer.body));
    assert.equal(updatedCustomer.body.data.customer.phone, '9740000001');
    assert.equal(updatedCustomer.body.data.customer.address, 'Pokhara');

    const duplicatePlate = await req('PATCH', `/api/v1/vehicles/${inlineVehicleId}`, {
      registrationNumber: 'बा ९९ प ९९९९',
    });
    assert.equal(duplicatePlate.status, 409);

    const updatedVehicle = await req('PATCH', `/api/v1/vehicles/${vehicleId}`, {
      registrationNumber: 'BAGMATI B KA 4321',
      type: 'scooter',
      make: 'Yamaha',
      model: 'Ray ZR',
      color: 'Blue',
      year: 2024,
    });
    assert.equal(updatedVehicle.status, 200, JSON.stringify(updatedVehicle.body));
    assert.equal(updatedVehicle.body.data.vehicle.normalizedRegistration, 'BAGMATIBKA4321');
    assert.equal(updatedVehicle.body.data.vehicle.type, 'scooter');
    assert.equal(updatedVehicle.body.data.vehicle.customer.name, 'Stage3 Edited Customer');

    const missing = await req('PATCH', `/api/v1/vehicles/${new mongoose.Types.ObjectId()}`, {
      make: 'Honda',
    });
    assert.equal(missing.status, 404);
  } finally {
    await Customer.deleteOne({ _id: otherCustomerId });
  }
});

test('vehicle profile enrichment: last odometer + next service due', skipOpts, async () => {
  const res = await req('GET', `/api/v1/vehicles/${vehicleId}`);
  const v = res.body.data.vehicle;
  assert.equal(v.lastOdometerKm, 12000);
  assert.ok(v.lastServiceBS.bsString.endsWith(' BS'));
  assert.ok(v.nextServiceDue && v.nextServiceDue.bs);
  assert.equal(typeof v.nextServiceDue.daysRemaining, 'number');
});

test('reports calendar heat by BS day + day services list', skipOpts, async () => {
  // 20 Sep 2026 AD = 4 Ashwin 2083 BS
  const created = await req('POST', `/api/v1/vehicles/${vehicleId}/service-records`, {
    serviceDate: '2026-09-20',
    customerComplaint: 'Reports calendar test',
    partsUsed: [{ name: 'Test part', quantity: 1, unitPrice: 1000 }],
    labourCharge: 0,
    amountPaid: 400,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const recId = created.body.data.serviceRecord._id;

  try {
    const cal = await req('GET', '/api/v1/reports/calendar?bsYear=2083&bsMonth=6');
    assert.equal(cal.status, 200);
    assert.equal(cal.body.data.monthNameEn, 'Ashwin');
    assert.equal(cal.body.data.daysInMonth, 31);
    const day4 = cal.body.data.days[3];
    assert.ok(day4.sales >= 1000, `expected >=1000 got ${day4.sales}`);
    assert.ok(day4.moneyReceived >= 400);
    assert.ok(cal.body.data.maxSales >= day4.sales);

    const day = await req('GET', '/api/v1/reports/day?date=2026-09-20');
    assert.equal(day.status, 200);
    assert.equal(day.body.data.bs.bsString, '4 Ashwin 2083 BS');
    const ours = day.body.data.services.find((s) => s._id === recId);
    assert.ok(ours, 'created record present in day list');
    assert.ok(day.body.data.summary.salesAmount >= 1000);

    // Day entries include quick sales too (combined chronological list).
    const sale = await req('POST', '/api/v1/sales', {
      itemName: 'Reports Day Sale',
      quantity: 1,
      unitPrice: 777,
      amountPaid: 777,
      date: '2026-09-20',
    });
    assert.equal(sale.status, 201, JSON.stringify(sale.body));
    createdSaleIds.push(sale.body.data.sale._id);
    const day2 = await req('GET', '/api/v1/reports/day?date=2026-09-20');
    const saleEntry = (day2.body.data.entries || []).find((e) => e.type === 'sale');
    assert.ok(saleEntry, 'quick sale present in unified day entries');
    assert.equal(saleEntry.title, 'Reports Day Sale');
    assert.ok(day2.body.data.sales.some((s) => s._id === sale.body.data.sale._id));
  } finally {
    await ServiceRecord.deleteOne({ _id: recId });
  }
});

test('reports period summary: month and year totals', skipOpts, async () => {
  const sale = await req('POST', '/api/v1/sales', {
    itemName: 'Period Test Part',
    quantity: 1,
    unitPrice: 2000,
    amountPaid: 1200,
    date: '2026-09-20', // 4 Ashwin 2083
  });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const expense = await req('POST', '/api/v1/expenses', {
    title: 'Period Test Expense',
    amount: 300,
    date: '2026-09-20',
  });
  assert.equal(expense.status, 201, JSON.stringify(expense.body));

  try {
    const month = await req('GET', '/api/v1/reports/summary?period=month&bsYear=2083&bsMonth=6');
    assert.equal(month.status, 200);
    const ms = month.body.data;
    assert.ok(ms.salesAmount >= 2000);
    assert.ok(ms.moneyReceived >= 1200);
    assert.ok(ms.dueAmount >= 800);
    assert.ok(ms.expenses >= 300);
    assert.ok(ms.transactions >= 1);
    assert.equal(ms.net, ms.moneyReceived - ms.expenses);

    const year = await req('GET', '/api/v1/reports/summary?period=year&bsYear=2083');
    assert.equal(year.status, 200);
    assert.ok(year.body.data.salesAmount >= ms.salesAmount);

    const bad = await req('GET', '/api/v1/reports/summary?period=week');
    assert.equal(bad.status, 400);
  } finally {
    await Sale.deleteOne({ _id: sale.body.data.sale._id });
    await Expense.deleteOne({ _id: expense.body.data.expense._id });
  }
});

test('dues: pending list oldest-first, mark sale paid removes it', skipOpts, async () => {
  const sale = await req('POST', '/api/v1/sales', {
    itemName: 'Dues Test Part',
    quantity: 1,
    unitPrice: 2000,
    amountPaid: 1200,
    customerName: 'Dues Test',
    customerPhone: '9800000009',
    date: '2026-09-20', // >30 days old -> overdue
  });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const saleId = sale.body.data.sale._id;

  try {
    const dues = await req('GET', '/api/v1/dues/pending');
    assert.equal(dues.status, 200);
    const items = dues.body.data.items;
    const ours = items.find((i) => i.id === saleId);
    assert.ok(ours, 'pending sale present');
    assert.equal(ours.kind, 'sale');
    assert.equal(ours.dueAmount, 800);
    assert.ok(ours.ageDays > 30);
    assert.ok(dues.body.data.overdueTotal >= 800);
    // oldest first
    const ages = items.map((i) => i.ageDays);
    assert.ok(ages.every((a, i) => i === 0 || ages[i - 1] >= a));

    const paid = await req('PATCH', `/api/v1/sales/${saleId}`, { amountPaid: 2000 });
    assert.equal(paid.body.data.sale.paymentStatus, 'paid');

    const after = await req('GET', '/api/v1/dues/pending');
    assert.ok(!after.body.data.items.some((i) => i.id === saleId));
  } finally {
    await Sale.deleteOne({ _id: saleId });
  }
});

test('edit + delete service record', skipOpts, async () => {
  const created = await req('POST', `/api/v1/vehicles/${vehicleId}/service-records`, {
    serviceDate: '2026-12-01',
    odometerKm: 13000,
    partsUsed: [{ name: 'Edit Test Part', quantity: 1, unitPrice: 1000 }],
    labourCharge: 200,
    amountPaid: 1200,
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const recId = created.body.data.serviceRecord._id;

  const fetched = await req('GET', `/api/v1/vehicles/${vehicleId}/service-records/${recId}`);
  assert.equal(fetched.status, 200);
  assert.equal(fetched.body.data.serviceRecord.totalCost, 1200);

  const edited = await req('PATCH', `/api/v1/vehicles/${vehicleId}/service-records/${recId}`, {
    odometerKm: 13500,
    partsUsed: [{ name: 'Edit Test Part', quantity: 2, unitPrice: 1000 }],
    labourCharge: 500,
    amountPaid: 1000,
  });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  assert.equal(edited.body.data.serviceRecord.odometerKm, 13500);
  assert.equal(edited.body.data.serviceRecord.totalCost, 2500);
  assert.equal(edited.body.data.serviceRecord.dueAmount, 1500);

  const deleted = await req('DELETE', `/api/v1/vehicles/${vehicleId}/service-records/${recId}`);
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.data.deleted, true);

  const gone = await req('GET', `/api/v1/vehicles/${vehicleId}/service-records/${recId}`);
  assert.equal(gone.status, 404);
});

test('offline sync: clientId creates are idempotent + sync/all snapshot', skipOpts, async () => {
  const clientId = `test-${Date.now()}`;
  const payload = {
    clientId,
    registrationNumber: 'BA 77 PA 7777',
    type: 'motorcycle',
    customer: { name: 'Sync Test', phone: '9800000010' },
  };
  const first = await req('POST', '/api/v1/vehicles', payload);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const vid = first.body.data.vehicle._id;
  const custId = first.body.data.vehicle.customer._id;

  try {
    // Retry with same clientId (simulates lost response) - no duplicate.
    const retry = await req('POST', '/api/v1/vehicles', payload);
    assert.equal(retry.body.data.vehicle._id, vid);

    const svcPayload = {
      clientId: `${clientId}-svc`,
      serviceDate: '2026-12-05',
      partsUsed: [{ name: 'Sync Part', quantity: 1, unitPrice: 500 }],
      labourCharge: 100,
      amountPaid: 600,
    };
    const s1 = await req('POST', `/api/v1/vehicles/${vid}/service-records`, svcPayload);
    const s2 = await req('POST', `/api/v1/vehicles/${vid}/service-records`, svcPayload);
    assert.equal(s1.body.data.serviceRecord._id, s2.body.data.serviceRecord._id);

    const all = await req('GET', '/api/v1/sync/all');
    assert.equal(all.status, 200);
    assert.ok(Array.isArray(all.body.data.vehicles));
    assert.ok(all.body.data.vehicles.some((v) => v._id === vid));
    assert.ok(all.body.data.services.some((s) => s.clientId === `${clientId}-svc`));
    assert.ok(all.body.data.customers.some((c) => c._id === custId));
  } finally {
    await ServiceRecord.deleteMany({ vehicle: vid });
    await Vehicle.deleteOne({ _id: vid });
    await Customer.deleteOne({ _id: custId });
  }
});

test('multi-garage isolation: header tenant sees only its own data', skipOpts, async () => {
  const Garage = require('../src/models/Garage');
  const g2 = await Garage.create({ name: 'Second Test Garage' });
  const hdr = { 'x-garage-id': String(g2._id) };

  async function reqH(method, path, body) {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...hdr },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  try {
    // Same plate as garage 1's test vehicle is allowed in garage 2.
    const reg = await reqH('POST', '/api/v1/vehicles', {
      registrationNumber: 'BA99PA9999',
      type: 'motorcycle',
      customer: { name: 'Tenant Two', phone: '9800000099' },
    });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    const vid2 = reg.body.data.vehicle._id;

    // Garage 2 sees its vehicle; garage 1 does not.
    const inG2 = await reqH('GET', '/api/v1/vehicles?q=BA99PA9999');
    assert.equal(inG2.body.data.vehicles.length, 1);

    // Default garage (no header) must not see garage 2's vehicle.
    const inG1 = await req('GET', '/api/v1/vehicles?q=BA99PA9999');
    const g1Ids = inG1.body.data.vehicles.map((v) => v._id);
    assert.ok(!g1Ids.includes(vid2));

    // Garage 2's sync snapshot contains only its own data.
    const sync2 = await reqH('GET', '/api/v1/sync/all');
    assert.ok(sync2.body.data.vehicles.some((v) => v._id === vid2));
    assert.ok(!sync2.body.data.vehicles.some((v) => v._id === vehicleId));

    await ServiceRecord.deleteMany({ vehicle: vid2 });
    await Vehicle.deleteOne({ _id: vid2 });
    await Customer.deleteMany({ garage: g2._id });
  } finally {
    await Garage.deleteOne({ _id: g2._id });
  }
});
