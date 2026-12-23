// Per-user garage provisioning: identity is the unique ownerClerkId,
// never the display name. Two users may both own a garage called
// "My Garage" — they must still be different documents.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { getOrCreateGarageForUser, renameGarage, listGaragesForUser } = require('../src/services/garageService');
const Garage = require('../src/models/Garage');

const USER_A = `test_user_a_${Date.now()}`;
const USER_B = `test_user_b_${Date.now()}`;

before(async () => {
  require('dotenv').config();
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
});

after(async () => {
  await Garage.deleteMany({ ownerClerkId: { $in: [USER_A, USER_B] } });
  await mongoose.disconnect();
});

test('each user gets a unique garage even with identical names', async () => {
  const a = await getOrCreateGarageForUser(USER_A, { email: 'a@example.com', name: 'Asha' });
  const b = await getOrCreateGarageForUser(USER_B, { email: 'b@example.com', name: 'Asha' });
  assert.notEqual(String(a._id), String(b._id));
  assert.equal(a.ownerClerkId, USER_A);
  assert.equal(b.ownerClerkId, USER_B);
});

test('provisioning is idempotent', async () => {
  const first = await getOrCreateGarageForUser(USER_A, {});
  const second = await getOrCreateGarageForUser(USER_A, {});
  assert.equal(String(first._id), String(second._id));
});

test('rename only affects the owner garage', async () => {
  const a = await getOrCreateGarageForUser(USER_A, {});
  const b = await getOrCreateGarageForUser(USER_B, {});
  const renamed = await renameGarage(a._id, USER_A, 'Asha Auto Works');
  assert.equal(renamed.name, 'Asha Auto Works');
  const bAfter = await Garage.findById(b._id);
  assert.notEqual(bAfter.name, 'Asha Auto Works');
  await assert.rejects(() => renameGarage(b._id, USER_A, 'Hijacked'), /not found/i);
});

test('list returns only the requesting user garages', async () => {
  const mine = await listGaragesForUser(USER_A);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].ownerClerkId, USER_A);
});
