const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/adminService');

const STATUSES = ['all', 'trial', 'active', 'expired', 'suspended'];

const me = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      admin: true,
      via: req.admin?.via,
      clerkId: req.admin?.clerkId || null,
      email: req.admin?.email || null,
    },
  });
});

const overview = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await adminService.overview() });
});

const renewals = asyncHandler(async (req, res) => {
  const garages = await adminService.renewalsDue(req.query.withinDays);
  res.json({ success: true, data: { garages } });
});

const daily = asyncHandler(async (req, res) => {
  const trend = await adminService.dailyTrend({ days: req.query.days, garageId: req.query.garageId || undefined });
  res.json({ success: true, data: { trend } });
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
  const garage = await adminService.updateGaragePlan(
    req.params.id,
    req.body?.action,
    req.body?.days,
    req.body?.endsAt
  );
  res.json({ success: true, data: { garage } });
});

const updateGarage = asyncHandler(async (req, res) => {
  const garage = await adminService.updateGarageInfo(req.params.id, req.body || {});
  res.json({ success: true, data: { garage } });
});

const deleteGarage = asyncHandler(async (req, res) => {
  const result = await adminService.deleteGarage(req.params.id);
  res.json({ success: true, data: result });
});

const listRecords = asyncHandler(async (req, res) => {
  const data = await adminService.listRecords(req.params.id, req.query.type || '', {
    q: req.query.q || '',
    page: req.query.page,
    limit: req.query.limit,
  });
  res.json({ success: true, data });
});

const listPayments = asyncHandler(async (req, res) => {
  const payments = await adminService.listPayments({
    garageId: req.query.garageId || undefined,
    limit: req.query.limit,
  });
  res.json({ success: true, data: { payments } });
});

const recordPayment = asyncHandler(async (req, res) => {
  const payment = await adminService.recordPayment(req.body?.garageId, req.body || {});
  res.json({ success: true, data: { payment } });
});

const deletePayment = asyncHandler(async (req, res) => {
  const result = await adminService.deletePayment(req.params.id);
  res.json({ success: true, data: result });
});

module.exports = {
  me, overview, renewals, daily,
  listGarages, getGarage, updatePlan, updateGarage, deleteGarage, listRecords,
  listPayments, recordPayment, deletePayment,
};
