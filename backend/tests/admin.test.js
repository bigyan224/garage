// Admin API: key auth, garage list/detail, plan actions. Uses the real
// MONGO_URI from backend/.env like the other integration tests and
// cleans up its own documents.
process.env.ADMIN_API_KEY = 'test-admin-key-for-admin-tests';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const Garage = require('../src/models/Garage');
const User = require('../src/models/User');
const Expense = require('../src/models/Expense');

let server;
let base;
let garageId;
let userId;
let expenseId;
const CLERK_ID = `test_admin_owner_${Date.now()}`;

before(async () => {
  require('dotenv').config();
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const garage = await Garage.create({
    name: `Admin Test Garage ${Date.now()}`,
    ownerClerkId: CLERK_ID,
    trialEndsAt: new Date(Date.now() + 15 * 86400000),
  });
  garageId = garage._id;
  const user = await User.create({ clerkId: CLERK_ID, email: 'admin-test@example.com', name: 'Admin Tester', garageId });
  userId = user._id;
  const expense = await Expense.create({ garage: garageId, title: 'Test expense', amount: 500 });
  expenseId = expense._id;
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) server.close();
  await Expense.deleteOne({ _id: expenseId });
  await User.deleteOne({ _id: userId });
  await Garage.deleteOne({ _id: garageId });
  await mongoose.disconnect();
});

const KEY = { 'x-admin-key': 'test-admin-key-for-admin-tests' };

async function req(method, path, { headers = {}, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

test('admin routes refuse requests without the key', async () => {
  const res = await req('GET', '/api/v1/admin/garages');
  assert.equal(res.status, 401);
});

test('email + password login issues a token that opens the admin API', async () => {
  const bad = await req('POST', '/api/v1/admin/login', {
    body: { email: 'bigyanacharya224@gmail.com', password: 'wrong-password' },
  });
  assert.equal(bad.status, 401);

  const login = await req('POST', '/api/v1/admin/login', {
    body: { email: 'bigyanacharya224@gmail.com', password: 'admin224' },
  });
  assert.equal(login.status, 200);
  const token = login.body.data.token;
  assert.ok(token.split('.').length === 3);

  const res = await req('GET', '/api/v1/admin/garages', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.garages.some((g) => String(g._id) === String(garageId)));
});

test('admin key lists garages with plan + stats', async () => {
  const res = await req('GET', '/api/v1/admin/garages', { headers: KEY });
  assert.equal(res.status, 200);
  const row = res.body.data.garages.find((g) => String(g._id) === String(garageId));
  assert.ok(row, 'test garage listed');
  assert.equal(row.plan, 'trial');
  assert.equal(row.owner.email, 'admin-test@example.com');
  assert.equal(row.stats.counts.expenses, 1);
  assert.equal(row.stats.expensesTotal, 500);
});

test('suspend locks the garage; extend restores paid access', async () => {
  let res = await req('PATCH', `/api/v1/admin/garages/${garageId}/plan`, {
    headers: KEY,
    body: { action: 'suspend' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.garage.suspended, true);
  assert.equal(res.body.data.garage.locked, true);

  res = await req('PATCH', `/api/v1/admin/garages/${garageId}/plan`, {
    headers: KEY,
    body: { action: 'extend', days: 30 },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.garage.plan, 'active');
  assert.equal(res.body.data.garage.suspended, false);
  assert.ok(new Date(res.body.data.garage.subscriptionEndsAt) > new Date());
});

test('garage detail returns stats and recent records', async () => {
  const res = await req('GET', `/api/v1/admin/garages/${garageId}`, { headers: KEY });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.garage._id, String(garageId));
  assert.equal(res.body.data.recentExpenses.length, 1);
  assert.equal(res.body.data.recentExpenses[0].title, 'Test expense');
});

test('set-end sets a custom plan end date', async () => {
  const endsAt = new Date(Date.now() + 45 * 86400000).toISOString();
  const res = await req('PATCH', `/api/v1/admin/garages/${garageId}/plan`, {
    headers: KEY,
    body: { action: 'set-end', endsAt },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.garage.plan, 'active');
  assert.equal(new Date(res.body.data.garage.subscriptionEndsAt).toISOString(), new Date(endsAt).toISOString());
});

test('garage info can be edited (minute control)', async () => {
  const res = await req('PATCH', `/api/v1/admin/garages/${garageId}`, {
    headers: KEY,
    body: { phone: '9812345678', address: 'Kathmandu' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.garage.phone, '9812345678');
  assert.equal(res.body.data.garage.address, 'Kathmandu');
});

test('records endpoint lists garage data with pagination shape', async () => {
  const res = await req('GET', `/api/v1/admin/garages/${garageId}/records?type=expenses`, { headers: KEY });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.total, 1);
  assert.equal(res.body.data.items[0].title, 'Test expense');
});

test('recording a payment extends the plan and can be deleted', async () => {
  const created = await req('POST', '/api/v1/admin/payments', {
    headers: KEY,
    body: { garageId: String(garageId), amount: 1200, days: 30, method: 'eSewa', note: 'test payment' },
  });
  assert.equal(created.status, 200);
  assert.equal(created.body.data.payment.daysApplied, 30);
  assert.equal(created.body.data.payment.amount, 1200);
  const paymentId = created.body.data.payment._id;

  const listed = await req('GET', `/api/v1/admin/payments?garageId=${garageId}`, { headers: KEY });
  assert.equal(listed.status, 200);
  assert.ok(listed.body.data.payments.some((p) => String(p._id) === String(paymentId)));

  const removed = await req('DELETE', `/api/v1/admin/payments/${paymentId}`, { headers: KEY });
  assert.equal(removed.status, 200);
});

test('lock-screen grace extension grants +1 day, capped, never when suspended', async () => {
  const { extendGraceDay } = require('../src/services/garageService');
  const past = new Date(Date.now() - 86400000);
  await Garage.updateOne(
    { _id: garageId },
    { $set: { trialEndsAt: past, subscriptionEndsAt: null, suspended: false, graceDaysUsed: 0 } }
  );

  const granted = await extendGraceDay(garageId);
  assert.equal(granted.graceDaysUsed, 1);
  assert.ok(new Date(granted.subscriptionEndsAt) > new Date());

  // Still active -> no more grace needed.
  await assert.rejects(() => extendGraceDay(garageId), /still active/);

  // Simulate two more expiries, then the cap (3) must refuse.
  await Garage.updateOne({ _id: garageId }, { $set: { subscriptionEndsAt: past } });
  await extendGraceDay(garageId);
  await Garage.updateOne({ _id: garageId }, { $set: { subscriptionEndsAt: past } });
  await extendGraceDay(garageId);
  await Garage.updateOne({ _id: garageId }, { $set: { subscriptionEndsAt: past } });
  await assert.rejects(() => extendGraceDay(garageId), /Grace extensions used up/);

  // Suspended by admin -> never self-extendable.
  await Garage.updateOne(
    { _id: garageId },
    { $set: { suspended: true, graceDaysUsed: 0 } }
  );
  await assert.rejects(() => extendGraceDay(garageId), /suspended/);
  await Garage.updateOne({ _id: garageId }, { $set: { suspended: false } });
});

test('overview and renewals respond', async () => {
  const ov = await req('GET', '/api/v1/admin/overview', { headers: KEY });
  assert.equal(ov.status, 200);
  assert.ok(ov.body.data.garages >= 1);
  const rn = await req('GET', '/api/v1/admin/renewals?withinDays=3650', { headers: KEY });
  assert.equal(rn.status, 200);
  assert.ok(Array.isArray(rn.body.data.garages));
});
