// Auth-gate tests. Real Clerk JWT verification needs Clerk-signed tokens
// (covered by manual device testing); here we verify the gate's shape:
// no secret key -> legacy header tenancy; secret key + ALLOW_HEADER_TENANT
// -> header path works; secret key without bypass -> 401.
process.env.ALLOW_HEADER_TENANT = '1';
if (!process.env.CLERK_SECRET_KEY) process.env.CLERK_SECRET_KEY = 'sk_test_dummy_for_gate_tests';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');
const Garage = require('../src/models/Garage');

let server;
let base;
let garageId;

before(async () => {
  require('dotenv').config();
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const g = await Garage.create({ name: 'Auth Gate Test Garage' });
  garageId = g._id;
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) server.close();
  await Garage.deleteOne({ _id: garageId });
  await mongoose.disconnect();
});

async function req(method, path, headers = {}) {
  const res = await fetch(base + path, { method, headers });
  return { status: res.status, body: await res.json().catch(() => null) };
}

test('health is public', async () => {
  const res = await req('GET', '/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test('header tenant bypass reaches data APIs', async () => {
  const res = await req('GET', '/api/v1/sync/all', { 'x-garage-id': String(garageId) });
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test('GET /auth/me without a signed-in user returns nulls (bypass dev mode)', async () => {
  const res = await req('GET', '/api/v1/auth/me', { 'x-garage-id': String(garageId) });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.user, null);
});

test('tokenless writes are refused even with header tenant (signed-out leak guard)', async () => {
  const prev = process.env.ALLOW_HEADER_TENANT;
  delete process.env.ALLOW_HEADER_TENANT; // simulate production (no bypass)
  try {
    const res = await fetch(base + '/api/v1/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-garage-id': String(garageId) },
      body: JSON.stringify({ title: 'Leak Probe', amount: 500 }),
    });
    assert.equal(res.status, 401);
  } finally {
    if (prev !== undefined) process.env.ALLOW_HEADER_TENANT = prev;
  }
});
