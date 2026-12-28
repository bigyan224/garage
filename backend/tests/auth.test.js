// Auth-gate tests. Real Supabase JWT verification is covered by the
// live smoke check (mint a token against the project, call the API);
// here we verify the gate's shape with the header-tenant escape hatch:
// tokenless + bypass -> header path; without bypass -> 401; garbage
// bearer tokens never authenticate.
process.env.ALLOW_HEADER_TENANT = '1';
// Must be set BEFORE requiring the app: requireAuth builds its JWKS
// resolver at module load from SUPABASE_URL.
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://afpswvjxenfjfmjilooy.supabase.co';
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

test('a garbage bearer token never authenticates', async () => {
  const prev = process.env.ALLOW_HEADER_TENANT;
  delete process.env.ALLOW_HEADER_TENANT;
  try {
    const res = await fetch(base + '/api/v1/sync/all', {
      headers: { Authorization: 'Bearer not-a-real-token', 'x-garage-id': String(garageId) },
    });
    assert.equal(res.status, 401);
  } finally {
    if (prev !== undefined) process.env.ALLOW_HEADER_TENANT = prev;
  }
});
