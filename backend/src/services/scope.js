const mongoose = require('mongoose');
const Garage = require('../models/Garage');

// Resolve the tenant for a request: explicit garageId (from the header),
// else the default garage. Legacy records created before multi-garage
// support have no `garage` field; they belong to the default garage, so
// its filter is { $or: [{ garage: id }, { garage: { $exists: false } }] }.
async function resolveGarageId(req) {
  if (req.garageId) return req.garageId;
  if (mongoose.connection.readyState !== 1) return null;
  const def = await Garage.findOne({ isDefault: true }).select('_id');
  return def?._id || null;
}

async function isDefaultGarage(id) {
  if (!id || mongoose.connection.readyState !== 1) return false;
  const def = await Garage.findOne({ isDefault: true }).select('_id');
  return def && String(def._id) === String(id);
}

// Filter that matches this garage's documents, including legacy
// unassigned ones when this is the default garage.
async function garageFilter(req) {
  const id = await resolveGarageId(req);
  if (!id) return {};
  if (await isDefaultGarage(id)) {
    return { $or: [{ garage: id }, { garage: { $exists: false } }] };
  }
  return { garage: id };
}

module.exports = { resolveGarageId, garageFilter, isDefaultGarage };
