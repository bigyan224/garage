const ApiError = require('../utils/ApiError');

// Plan/trial logic (mirrors store-pos shopService, adapted to Garage
// documents). The server clock is authoritative — clients never decide
// whether a garage is locked, they only render what we compute here.
const DAY_MS = 24 * 60 * 60 * 1000;
const TRIAL_DAYS = 15;

// Current Terms of Service version (mirrors the app's TERMS_VERSION and
// the version header on the hosted legal pages). Bump all three
// together when terms change — garages below it get gated again.
const CURRENT_TERMS_VERSION = 1;
// How many 1-day self-extensions a locked (expired, not suspended)
// garage may claim from its lock screen before it must truly renew.
const MAX_GRACE_DAYS = 3;
const LIFETIME_END = new Date('2100-01-01T00:00:00.000Z');

function toDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function trialEndsAtFromNow(now = new Date()) {
  return new Date(now.getTime() + TRIAL_DAYS * DAY_MS);
}

// Current plan from the garage's dates: paid period wins, else the
// trial window, else expired. Legacy garages with neither date (never
// provisioned since this feature landed) are treated as an open trial
// so nothing locks by accident — provisioning backfills real dates.
function planOf(garage, now = new Date()) {
  const trialEndsAt = toDate(garage?.trialEndsAt);
  const subscriptionEndsAt = toDate(garage?.subscriptionEndsAt);
  const suspended = Boolean(garage?.suspended);
  const planEndsAt = subscriptionEndsAt || trialEndsAt;

  let plan;
  let locked;
  if (suspended) {
    plan = 'expired';
    locked = true;
  } else if (subscriptionEndsAt && subscriptionEndsAt > now) {
    plan = 'active';
    locked = false;
  } else if (trialEndsAt && trialEndsAt > now) {
    plan = 'trial';
    locked = false;
  } else if (!planEndsAt) {
    plan = 'trial';
    locked = false;
  } else {
    plan = 'expired';
    locked = true;
  }

  const daysLeft = planEndsAt
    ? Math.ceil((planEndsAt.getTime() - now.getTime()) / DAY_MS)
    : null;

  const graceDaysUsed = Math.max(0, Number(garage?.graceDaysUsed) || 0);
  return {
    plan,
    locked,
    suspended,
    // Running on borrowed grace time: unlocked, but only because the
    // owner claimed lock-screen extensions (reset on any admin renewal).
    onGrace: !locked && graceDaysUsed > 0 && plan === 'active',
    graceDaysUsed,
    graceRemaining: Math.max(MAX_GRACE_DAYS - graceDaysUsed, 0),
    trialEndsAt: trialEndsAt ? trialEndsAt.toISOString() : null,
    subscriptionEndsAt: subscriptionEndsAt ? subscriptionEndsAt.toISOString() : null,
    planEndsAt: planEndsAt ? planEndsAt.toISOString() : null,
    daysLeft,
  };
}

// Clerk IDs that bypass the lock (the seller's own accounts). Set
// ADMIN_CLERK_IDS on the server (comma-separated) in production.
function isAdminClerk(clerkId) {
  if (!clerkId) return false;
  const list = String(process.env.ADMIN_CLERK_IDS || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  return list.includes(clerkId);
}

function subscriptionPayload(garage, { clerkId } = {}) {
  const admin = isAdminClerk(clerkId);
  const base = planOf(garage);
  return {
    ...base,
    isAdmin: admin,
    // Admins keep full access in the app even if their test garage's
    // trial lapses; everyone else sees the lock screen.
    locked: admin ? false : base.locked,
  };
}

function clampDays(days, fallback, max) {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0 || n > max) {
    throw new ApiError(400, `Days must be between 1 and ${max}`);
  }
  return Math.floor(n) || fallback;
}

// Admin plan actions -> the $set patch for a garage (pure; testable).
function applyPlanAction(garage, action, days, now = new Date(), endsAt) {
  switch (action) {
    case 'extend': {
      const n = clampDays(days, 30, 3650);
      const subEnd = toDate(garage?.subscriptionEndsAt);
      const base = Math.max(now.getTime(), subEnd ? subEnd.getTime() : 0);
      return {
        subscriptionEndsAt: new Date(base + n * DAY_MS),
        suspended: false,
        graceDaysUsed: 0,
      };
    }
    case 'lifetime':
      return { subscriptionEndsAt: LIFETIME_END, suspended: false, graceDaysUsed: 0 };
    case 'set-end': {
      const end = toDate(endsAt || days);
      if (!end) throw new ApiError(400, 'A valid end date is required');
      return { subscriptionEndsAt: end, suspended: false, graceDaysUsed: 0 };
    }
    case 'suspend':
      return { suspended: true };
    case 'resume': {
      const current = planOf(garage, now);
      if (!current.planEndsAt || current.locked) {
        return {
          suspended: false,
          trialEndsAt: trialEndsAtFromNow(now),
          subscriptionEndsAt: null,
          graceDaysUsed: 0,
        };
      }
      return { suspended: false };
    }
    case 'trial': {
      const n = clampDays(days, TRIAL_DAYS, 365);
      return {
        trialEndsAt: new Date(now.getTime() + n * DAY_MS),
        subscriptionEndsAt: null,
        suspended: false,
        graceDaysUsed: 0,
      };
    }
    case 'end-trial':
      // Ends the trial immediately. A live paid subscription is
      // untouched (subscriptionEndsAt still wins in planOf).
      return { trialEndsAt: now, suspended: false };
    default:
      throw new ApiError(400, 'Unknown plan action');
  }
}

module.exports = {
  TRIAL_DAYS,
  CURRENT_TERMS_VERSION,
  MAX_GRACE_DAYS,
  DAY_MS,
  LIFETIME_END,
  toDate,
  trialEndsAtFromNow,
  planOf,
  isAdminClerk,
  subscriptionPayload,
  applyPlanAction,
};
