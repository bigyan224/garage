const asyncHandler = require('../utils/asyncHandler');
const garageService = require('../services/garageService');
const ApiError = require('../utils/ApiError');

// Single-garage-per-user model: list returns only the signed-in user's
// own garage(s) (at most one today). No create/delete endpoints —
// provisioning happens automatically on first sign-in (requireAuth).
const listGarages = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.json({ success: true, data: { garages: [] } });
  }
  const garages = await garageService.listGaragesForUser(req.user.clerkId);
  res.json({ success: true, data: { garages } });
});

// Rename the signed-in user's own garage. Ownership is enforced by
// ownerClerkId scoping in the service.
const renameGarage = asyncHandler(async (req, res) => {
  if (!req.user) throw new ApiError(401, 'Sign in required');
  const garage = await garageService.renameGarage(req.params.id, req.user.clerkId, req.body?.name);
  res.json({ success: true, data: { garage } });
});

const getDefaultGarage = asyncHandler(async (req, res) => {
  const garage = await garageService.ensureDefaultGarage();
  res.json({ success: true, data: { garage } });
});

module.exports = { listGarages, renameGarage, getDefaultGarage };
