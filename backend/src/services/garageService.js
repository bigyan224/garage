const Garage = require('../models/Garage');
const ApiError = require('../utils/ApiError');
const { trialEndsAtFromNow } = require('./subscriptionService');

// Backfill for garages created before plans existed (and a safety net
// for the legacy default garage): first touch after this feature lands
// starts their 15-day trial. New garages get trialEndsAt at creation.
async function ensureTrialForGarage(garage) {
  if (!garage || garage.trialEndsAt || garage.subscriptionEndsAt) return garage;
  const trialEndsAt = trialEndsAtFromNow();
  try {
    await Garage.updateOne(
      {
        _id: garage._id,
        trialEndsAt: { $in: [null] },
        subscriptionEndsAt: { $in: [null] },
      },
      { $set: { trialEndsAt } }
    );
    garage.trialEndsAt = trialEndsAt;
  } catch {}
  return garage;
}

async function ensureDefaultGarage() {
  let def = await Garage.findOne({ isDefault: true });
  if (!def) {
    def = await Garage.create({ name: 'My Garage', isDefault: true, trialEndsAt: trialEndsAtFromNow() });
  } else {
    def = await ensureTrialForGarage(def);
  }
  return def;
}

// Provision (or fetch) the single garage owned by a Clerk user.
// Idempotent: concurrent first-sign-ins return the same garage.
async function getOrCreateGarageForUser(clerkId, { email, name } = {}) {
  const existing = await Garage.findOne({ ownerClerkId: clerkId });
  if (existing) return ensureTrialForGarage(existing);

  const displayName =
    [name, email && email.split('@')[0]]
      .find((v) => typeof v === 'string' && v.trim().length >= 2)
      ?.trim() || 'My Garage';

  try {
    return await Garage.create({
      name: `${displayName}'s Garage`.slice(0, 80),
      ownerClerkId: clerkId,
      isDefault: false,
      // Every new account starts with a free 15-day trial.
      trialEndsAt: trialEndsAtFromNow(),
      subscriptionEndsAt: null,
      suspended: false,
    });
  } catch (err) {
    // Lost a race with a concurrent first sign-in: return the winner.
    if (err.code === 11000) {
      const raced = await Garage.findOne({ ownerClerkId: clerkId });
      if (raced) return raced;
    }
    throw err;
  }
}

// The signed-in user's own garage(s) — currently at most one.
async function listGaragesForUser(clerkId) {
  return Garage.find({ ownerClerkId: clerkId }).sort({ createdAt: 1 });
}

// Rename-only (no create/delete garage in the single-garage model).
async function renameGarage(garageId, ownerClerkId, name) {
  const clean = String(name || '').trim();
  if (clean.length < 2) throw new ApiError(400, 'Garage name must be at least 2 characters');
  const garage = await Garage.findOneAndUpdate(
    { _id: garageId, ownerClerkId },
    { $set: { name: clean } },
    { new: true }
  );
  if (!garage) throw new ApiError(404, 'Garage not found');
  return garage;
}

async function getGarageById(id) {
  const garage = await Garage.findById(id);
  if (!garage) throw new ApiError(404, 'Garage not found');
  return garage;
}

module.exports = {
  ensureDefaultGarage,
  ensureTrialForGarage,
  getOrCreateGarageForUser,
  listGaragesForUser,
  renameGarage,
  getGarageById,
};
