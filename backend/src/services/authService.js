const User = require('../models/User');
const Garage = require('../models/Garage');
const { ensureDefaultGarage, ensureTrialForGarage, getOrCreateGarageForUser } = require('./garageService');

// GET /auth/me: the signed-in user + their garage. Provisions on first
// call: safe on every request — finds or creates the DB user (keyed by
// Supabase user id) and their unique garage. Profile fields arrive in
// the verified token (email/user_metadata), no external lookup needed.
async function getOrProvisionUser(supabaseId, { email = '', name = '' } = {}) {
  let user = await User.findOne({ clerkId: supabaseId });
  if (user) {
    let garage = await Garage.findById(user.garageId);
    if (!garage) {
      garage = await getOrCreateGarageForUser(supabaseId, { email: user.email || email, name: user.name || name });
      user.garageId = garage._id;
      await user.save();
    } else {
      garage = await ensureTrialForGarage(garage);
      if (!garage.ownerClerkId) {
        try {
          await Garage.updateOne(
            { _id: garage._id, ownerClerkId: { $exists: false } },
            { $set: { ownerClerkId: supabaseId } }
          );
          garage.ownerClerkId = supabaseId;
        } catch {}
      }
    }
    return { user, garage };
  }

  const claimed = process.env.DEFAULT_GARAGE_OWNER_ID === supabaseId;
  let garage = claimed
    ? await ensureDefaultGarage()
    : await getOrCreateGarageForUser(supabaseId, { email, name });
  if (claimed && !garage.ownerClerkId) {
    // The designated owner must actually own the default garage;
    // otherwise owner-scoped rename/list operations can never match it.
    try {
      await Garage.updateOne(
        { _id: garage._id, ownerClerkId: { $exists: false } },
        { $set: { ownerClerkId: supabaseId } }
      );
      garage = await Garage.findById(garage._id);
    } catch {}
  }

  try {
    user = await User.create({ clerkId: supabaseId, email, name, garageId: garage._id, role: 'owner' });
  } catch (err) {
    if (err.code === 11000) {
      user = await User.findOne({ clerkId: supabaseId });
      if (user) return { user, garage: await Garage.findById(user.garageId) };
    }
    throw err;
  }
  return { user, garage };
}

async function getMe(userId) {
  return getOrProvisionUser(userId);
}

function cleanDeviceStr(value, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// POST /auth/heartbeat payload from the signed-in app (every ~30s while
// foregrounded + on foreground/sign-in): stamps lastSeenAt (admin reads
// "app open now" from it) and the device identity. A sessionStartedAt
// newer than the stored one means a fresh sign-in/app session on this
// phone, so lastLoginAt moves to now (server time of first ping).
async function recordHeartbeat(clerkId, payload = {}) {
  const user = await User.findOne({ clerkId }).lean();
  if (!user) return null;
  const now = new Date();
  const patch = { lastSeenAt: now };
  const deviceFields = [
    ['deviceId', payload.deviceId],
    ['deviceName', payload.deviceName],
    ['devicePlatform', payload.platform],
    ['deviceOsVersion', payload.osVersion != null ? String(payload.osVersion) : ''],
    ['appVersion', payload.appVersion],
  ];
  for (const [field, value] of deviceFields) {
    const cleaned = cleanDeviceStr(value);
    if (cleaned) patch[field] = cleaned;
  }
  const started = payload.sessionStartedAt ? new Date(payload.sessionStartedAt) : null;
  if (
    started &&
    !Number.isNaN(started.getTime()) &&
    (!user.currentSessionStartedAt || started > new Date(user.currentSessionStartedAt))
  ) {
    patch.currentSessionStartedAt = started;
    patch.lastLoginAt = now;
  }
  return User.findOneAndUpdate({ _id: user._id }, { $set: patch }, { new: true }).lean();
}

module.exports = { getMe, getOrProvisionUser, recordHeartbeat };
