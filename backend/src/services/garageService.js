const Garage = require('../models/Garage');
const ApiError = require('../utils/ApiError');

async function ensureDefaultGarage() {
  let def = await Garage.findOne({ isDefault: true });
  if (!def) {
    def = await Garage.create({ name: 'My Garage', isDefault: true });
  }
  return def;
}

async function listGarages() {
  return Garage.find().sort({ createdAt: 1 });
}

async function createGarage(data) {
  if (!data || !String(data.name || '').trim()) {
    throw new ApiError(400, 'Garage name is required');
  }
  return Garage.create({
    name: data.name,
    phone: data.phone || '',
    address: data.address || '',
    isDefault: false,
  });
}

async function getGarageById(id) {
  const garage = await Garage.findById(id);
  if (!garage) throw new ApiError(404, 'Garage not found');
  return garage;
}

module.exports = { ensureDefaultGarage, listGarages, createGarage, getGarageById };
