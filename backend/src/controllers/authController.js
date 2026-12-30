const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
const garageService = require('../services/garageService');
const ApiError = require('../utils/ApiError');
const { subscriptionPayload } = require('../services/subscriptionService');

// GET /auth/me is exempt from the subscription gate: a locked garage
// must still be able to learn its plan state (and clear the lock the
// moment the admin extends it).
const getMe = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json({ success: true, data: { user: null, garage: null, subscription: null } });
  }
  const { user, garage } = await authService.getMe(req.user.clerkId);
  res.json({
    success: true,
    data: { user, garage, subscription: subscriptionPayload(garage, { clerkId: req.user.clerkId }) },
  });
});

// POST /auth/grace-extend: lock-screen "+1 day" (exempt from the
// subscription gate — it is the way OUT of the lock for expired
// garages, capped server-side; suspended garages are refused).
const graceExtend = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Sign in required');
  const garage = await garageService.extendGraceDay(req.user.garageId);
  res.json({
    success: true,
    data: { garage, subscription: subscriptionPayload(garage, { clerkId: req.user.clerkId }) },
  });
});

// POST /auth/accept-terms { version }: checkbox acceptance from the
// first-run terms gate. Exempt from the subscription gate (a locked
// garage that never accepted still needs the legal record).
const acceptTerms = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Sign in required');
  const garage = await garageService.acceptTerms(req.user.garageId, req.body?.version);
  res.json({
    success: true,
    data: { garage, subscription: subscriptionPayload(garage, { clerkId: req.user.clerkId }) },
  });
});

// POST /auth/heartbeat { deviceId, deviceName, platform, osVersion,
// appVersion, sessionStartedAt }: device presence ping from the
// signed-in app (admin panel shows phone + last login + online now).
// Exempt from the subscription gate like /me.
const heartbeat = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Sign in required');
  const user = await authService.recordHeartbeat(req.user.clerkId, req.body || {});
  res.json({
    success: true,
    data: {
      lastSeenAt: user?.lastSeenAt || null,
      lastLoginAt: user?.lastLoginAt || null,
      isOnline: true,
    },
  });
});

module.exports = { getMe, graceExtend, acceptTerms, heartbeat };
