const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const getMe = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json({ success: true, data: { user: null, garage: null } });
  }
  const { user, garage } = await authService.getMe(req.user.clerkId);
  res.json({ success: true, data: { user, garage } });
});

module.exports = { getMe };
