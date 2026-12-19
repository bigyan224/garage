const asyncHandler = require('../utils/asyncHandler');
const statsService = require('../services/statsService');

const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await statsService.getDashboardStats(req.garageId);
  res.json({ success: true, data: stats });
});

module.exports = { getDashboardStats };
