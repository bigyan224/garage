const mongoose = require('mongoose');
const Garage = require('../models/Garage');

// Pre-auth tenancy (auth comes later): clients send x-garage-id; when absent
// we fall back to the garage flagged isDefault (legacy single-shop data),
// so existing installs keep working unchanged. The default id is cached
// after first resolution — querying per-request would stall every no-DB
// health check and cost a round trip per call.
let cachedDefaultId;
let defaultPromise = null;

async function resolveDefaultGarageId() {
  if (cachedDefaultId !== undefined) return cachedDefaultId;
  if (mongoose.connection.readyState !== 1) return null;
  if (!defaultPromise) {
    defaultPromise = Garage.findOne({ isDefault: true })
      .select('_id')
      .lean()
      .then((doc) => {
        cachedDefaultId = doc?._id || null;
        return cachedDefaultId;
      })
      .catch(() => null)
      .finally(() => {
        defaultPromise = null;
      });
  }
  return defaultPromise;
}

async function garageScope(req, res, next) {
  try {
    // Health checks must stay public and DB-light.
    if (req.path === '/api/v1/health' || req.path.startsWith('/api/v1/health/')) {
      req.garageId = null;
      req.resolveGarageId = async () => null;
      req.garageFilter = async () => ({});
      return next();
    }
    const headerId = req.get('x-garage-id');
    if (headerId && mongoose.isValidObjectId(headerId)) {
      req.garageId = headerId;
    } else {
      req.garageId = await resolveDefaultGarageId();
    }
    req.resolveGarageId = async () => req.garageId;
    req.garageFilter = async () => ({ garage: req.garageId });
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = garageScope;
