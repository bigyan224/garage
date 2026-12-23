const asyncHandler = require('../utils/asyncHandler');
const vehicleService = require('../services/vehicleService');

const registerVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.registerVehicle(req.body, req.garageId);
  res.status(201).json({ success: true, data: { vehicle } });
});

const searchVehicles = asyncHandler(async (req, res) => {
  const vehicles = await vehicleService.searchVehicles(req.query.q, req.query.type, req.garageId);
  res.json({ success: true, data: { vehicles } });
});

const getVehicleById = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.getVehicleById(req.params.id, req.garageId);
  res.json({ success: true, data: { vehicle } });
});

const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVehicle(req.params.id, req.body, req.garageId);
  res.json({ success: true, data: { vehicle } });
});

module.exports = { registerVehicle, searchVehicles, getVehicleById, updateVehicle };
