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

test('admin page is served at /admin', async () => {
  const res = await fetch(base + '/admin');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /GarageKhata Admin/);
});
