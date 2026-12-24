const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/adminService');

const STATUSES = ['all', 'trial', 'active', 'expired', 'suspended'];

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { admin: true, via: req.admin?.via, clerkId: req.admin?.clerkId || null } });
});

const listGarages = asyncHandler(async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : 'all';
  const garages = await adminService.listGarages({ q: req.query.q || '', status });
  res.json({ success: true, data: { garages } });
});

const getGarage = asyncHandler(async (req, res) => {
  const detail = await adminService.getGarageDetail(req.params.id);
  res.json({ success: true, data: detail });
});

const updatePlan = asyncHandler(async (req, res) => {
  const garage = await adminService.updateGaragePlan(req.params.id, req.body?.action, req.body?.days);
  res.json({ success: true, data: { garage } });
});

module.exports = { me, listGarages, getGarage, updatePlan };
