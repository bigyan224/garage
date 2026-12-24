const { clerkClient } = require('@clerk/express');
const User = require('../models/User');
const Garage = require('../models/Garage');
const { ensureDefaultGarage, ensureTrialForGarage, getOrCreateGarageForUser } = require('./garageService');

// GET /auth/me: the signed-in user + their garage. Provisions on first
// call (store-pos ensureDefaultShop pattern): safe on every request —
// finds or creates the DB user (by Clerk id) and their unique garage.
async function getOrProvisionUser(clerkId) {
  let user = await User.findOne({ clerkId });
  if (user) {
    let garage = await Garage.findById(user.garageId);
    if (!garage) {
      garage = await getOrCreateGarageForUser(clerkId, { email: user.email, name: user.name });
      user.garageId = garage._id;
      await user.save();
    } else {
      garage = await ensureTrialForGarage(garage);
      if (!garage.ownerClerkId) {
        try {
          await Garage.updateOne(
            { _id: garage._id, ownerClerkId: { $exists: false } },
            { $set: { ownerClerkId: clerkId } }
          );
          garage.ownerClerkId = clerkId;
        } catch {}
      }
    }
    return { user, garage };
  }

  let email = '';
  let name = '';
  try {
    const clerkUser = await clerkClient().users.getUser(clerkId);
    email = clerkUser?.primaryEmailAddress?.emailAddress || '';
    name = clerkUser?.fullName || '';
  } catch {}

  const claimed = process.env.DEFAULT_GARAGE_OWNER_ID === clerkId;
  let garage = claimed
    ? await ensureDefaultGarage()
    : await getOrCreateGarageForUser(clerkId, { email, name });
  if (claimed && !garage.ownerClerkId) {
    // The designated owner must actually own the default garage;
    // otherwise owner-scoped rename/list operations can never match it.
    try {
      await Garage.updateOne(
        { _id: garage._id, ownerClerkId: { $exists: false } },
        { $set: { ownerClerkId: clerkId } }
      );
      garage = await Garage.findById(garage._id);
    } catch {}
  }

  try {
    user = await User.create({ clerkId, email, name, garageId: garage._id, role: 'owner' });
  } catch (err) {
    if (err.code === 11000) {
      user = await User.findOne({ clerkId });
      if (user) return { user, garage: await Garage.findById(user.garageId) };
    }
    throw err;
  }
  return { user, garage };
}

async function getMe(userId) {
  return getOrProvisionUser(userId);
}

module.exports = { getMe, getOrProvisionUser };
