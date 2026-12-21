const User = require('../models/User');
const Garage = require('../models/Garage');
const ApiError = require('../utils/ApiError');
const { ensureDefaultGarage } = require('./garageService');

// GET /auth/me: the signed-in user + their garage (created on first call
// by requireAuth). Garage switches in the mobile app go through Garage
// endpoints, not this.
async function getMe(userId) {
  const user = await User.findOne({ clerkId: userId });
  if (!user) throw new ApiError(404, 'User profile not found');
  const garage = await Garage.findById(user.garageId);
  return { user, garage };
}

module.exports = { getMe };
