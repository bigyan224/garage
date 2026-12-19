const asyncHandler = require('../utils/asyncHandler');
const garageService = require('../services/garageService');

const listGarages = asyncHandler(async (req, res) => {
  const garages = await garageService.listGarages();
  res.json({ success: true, data: { garages } });
});

const createGarage = asyncHandler(async (req, res) => {
  const garage = await garageService.createGarage(req.body);
  res.status(201).json({ success: true, data: { garage } });
});

const getDefaultGarage = asyncHandler(async (req, res) => {
  const garage = await garageService.ensureDefaultGarage();
  res.json({ success: true, data: { garage } });
});

module.exports = { listGarages, createGarage, getDefaultGarage };
