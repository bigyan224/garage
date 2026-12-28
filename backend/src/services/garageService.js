const Garage = require('../models/Garage');
const ApiError = require('../utils/ApiError');
const {
  trialEndsAtFromNow,
  planOf,
  toDate,
  MAX_GRACE_DAYS,
  DAY_MS,
  CURRENT_TERMS_VERSION,
} = require('./subscriptionService');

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

// Self-service lock-screen extension: a garage that locked through
// natural expiry may claim +1 day of paid time, up to MAX_GRACE_DAYS
// times per expiry. Suspended garages (admin stop) can never use it.
// Any admin renewal resets graceDaysUsed (see applyPlanAction).
async function extendGraceDay(garageId) {
  const garage = await Garage.findById(garageId);
  if (!garage) throw new ApiError(404, 'Garage not found');
  if (garage.suspended) {
    throw new ApiError(403, 'This garage has been suspended. Contact support to restore access.');
  }
  const plan = planOf(garage);
  if (!plan.locked) throw new ApiError(400, 'Your plan is still active — no extension needed');
  const used = Math.max(0, Number(garage.graceDaysUsed) || 0);
  if (used >= MAX_GRACE_DAYS) {
    throw new ApiError(403, 'Grace extensions used up. Please contact support to renew your plan.');
  }
  const now = new Date();
  const base = Math.max(
    now.getTime(),
    (toDate(garage.trialEndsAt) || new Date(0)).getTime(),
    (toDate(garage.subscriptionEndsAt) || new Date(0)).getTime()
  );
  garage.subscriptionEndsAt = new Date(base + DAY_MS);
  garage.graceDaysUsed = used + 1;
  await garage.save();
  return garage;
}

// Records a checkbox acceptance of the Terms (exact current version
// only — anything else is a client bug/downgrade). Returns the garage.
async function acceptTerms(garageId, version) {
  if (version !== CURRENT_TERMS_VERSION) {
    throw new ApiError(400, `Terms version must be ${CURRENT_TERMS_VERSION}`);
  }
  const garage = await Garage.findByIdAndUpdate(
    garageId,
    { $set: { termsAcceptedVersion: version, termsAcceptedAt: new Date() } },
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
  extendGraceDay,
  acceptTerms,
  getGarageById,
};
