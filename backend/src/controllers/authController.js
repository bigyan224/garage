const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');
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

module.exports = { getMe };
