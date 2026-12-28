const Vehicle = require('../models/Vehicle');
const Customer = require('../models/Customer');
const ServiceRecord = require('../models/ServiceRecord');
const ApiError = require('../utils/ApiError');
const { normalizePlate } = require('../utils/normalizePlate');
const { normalizeNepalPhone } = require('../utils/normalizePhone');
const { formatBs } = require('../utils/nepalDate');
const { findOrCreateByPhone, escapeRegExp } = require('./customerService');
const { kathmanduTodayRange } = require('./statsService');

const DAY_MS = 86400000;
const NEXT_SERVICE_INTERVAL_DAYS = 90;

const { garageFilter } = require('./scope');

async function garageScopeFilter(garageId) {
  return garageId ? garageFilter({ garageId }) : {};
}

async function registerVehicle(data, garageId) {
  if (data?.clientId) {
    const existingByClient = await Vehicle.findOne({ clientId: data.clientId }).populate('customer');
    if (existingByClient) return enrichVehicle(existingByClient);
  }
  if (!data || !data.registrationNumber) {
    throw new ApiError(400, 'Registration number is required');
  }
  const normalized = normalizePlate(data.registrationNumber);
  if (!normalized) {
    throw new ApiError(400, 'Registration number is not recognizable (check plate letters/numbers)');
  }

  const existing = await Vehicle.findOne({
    normalizedRegistration: normalized,
    ...(await garageScopeFilter(garageId)),
  });
  if (existing) {
    throw new ApiError(409, `Vehicle ${existing.registrationNumber} is already registered`);
  }

  let customerId;
  if (data.customerId) {
    const customerFilter = { _id: data.customerId, ...(await garageScopeFilter(garageId)) };
    const customer = await Customer.findOne(customerFilter);
    if (!customer) throw new ApiError(404, 'Customer not found');
    customerId = customer._id;
  } else if (data.customer) {
    const { customer } = await findOrCreateByPhone(data.customer, garageId);
    customerId = customer._id;
  } else {
    throw new ApiError(400, 'Customer (customerId or customer {name, phone}) is required');
  }

  const vehicle = await Vehicle.create({
    garage: garageId || undefined,
    clientId: data.clientId || undefined,
    registrationNumber: data.registrationNumber,
    type: data.type,
    make: data.make || '',
    model: data.model || '',
    color: data.color || '',
    year: data.year,
    customer: customerId,
  });
  return enrichVehicle(await vehicle.populate('customer'));
}

function typeFilter(type) {
  return type === 'motorcycle' || type === 'scooter' || type === 'car' ? { type } : {};
}

// Attach last-service facts (odometer, next due = last service + 90 days)
// so list cards and the profile can show them without extra requests.
async function enrichVehicle(vehicle) {
  const obj = typeof vehicle.toObject === 'function' ? vehicle.toObject() : { ...vehicle };
  const latest = await ServiceRecord.findOne({ vehicle: obj._id })
    .sort({ serviceDate: -1, createdAt: -1 })
    .select('serviceDate odometerKm');

  if (!latest) {
    obj.lastOdometerKm = null;
    obj.lastServiceDate = null;
    obj.lastServiceBS = null;
    obj.nextServiceDue = null;
    return obj;
  }

  const dueDate = new Date(new Date(latest.serviceDate).getTime() + NEXT_SERVICE_INTERVAL_DAYS * DAY_MS);
  const { start: todayStart } = kathmanduTodayRange();
  obj.lastOdometerKm = latest.odometerKm ?? null;
  obj.lastServiceDate = latest.serviceDate;
  obj.lastServiceBS = safeFormat(latest.serviceDate);
  obj.nextServiceDue = {
    date: dueDate,
    bs: safeFormat(dueDate),
    daysRemaining: Math.ceil((dueDate - todayStart) / DAY_MS),
  };
  return obj;
}

async function enrichVehicles(vehicles) {
  const out = [];
  for (const v of vehicles) out.push(await enrichVehicle(v));
  return out;
}

function safeFormat(date) {
  try {
    return formatBs(date);
  } catch {
    return null;
  }
}

// Flexible search: plate (any formatting/script), customer name, or phone.
// Optional type filter: 'motorcycle' | 'scooter' | 'car'. Scoped to one garage.
async function searchVehicles(q, type, garageId) {
  const filter = { ...typeFilter(type), ...(await garageScopeFilter(garageId)) };
  const query = typeof q === 'string' ? q.trim() : '';

  if (!query) {
    const vehicles = await Vehicle.find(filter)
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('customer');
    return enrichVehicles(vehicles);
  }

  const key = normalizePlate(query);
  if (key) {
    const exact = await Vehicle.findOne({ normalizedRegistration: key, ...filter }).populate('customer');
    if (exact) return enrichVehicles([exact]);
  }

  const results = [];
  const seen = new Set();
  const push = (v) => {
    if (!seen.has(String(v._id))) {
      seen.add(String(v._id));
      results.push(v);
    }
  };

  if (key) {
    const byPlate = await Vehicle.find({
      normalizedRegistration: new RegExp(escapeRegExp(key), 'i'),
      ...filter,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('customer');
    byPlate.forEach(push);
  }

  // Customer name / phone match (within this garage)
  const phoneDigits = normalizeNepalPhone(query);
  const or = [{ name: new RegExp(escapeRegExp(query), 'i') }];
  if (phoneDigits.length >= 4) or.push({ phone: new RegExp(escapeRegExp(phoneDigits), 'i') });
  const customers = await Customer.find({
    $and: [await garageScopeFilter(garageId), { $or: or }],
  }).select('_id');
  if (customers.length) {
    const byCustomer = await Vehicle.find({
      customer: { $in: customers.map((c) => c._id) },
      ...filter,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('customer');
    byCustomer.forEach(push);
  }

  return enrichVehicles(results.slice(0, 20));
}

async function getVehicleById(id, garageId) {
  const filter = { _id: id, ...(await garageScopeFilter(garageId)) };
  const vehicle = await Vehicle.findOne(filter).populate('customer');
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  return enrichVehicle(vehicle);
}

async function updateVehicle(id, data, garageId) {
  if (!data || typeof data !== 'object') {
    throw new ApiError(400, 'Vehicle fields are required');
  }

  const filter = { _id: id, ...(await garageScopeFilter(garageId)) };
  const vehicle = await Vehicle.findOne(filter);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');

  let nextPlate = vehicle.registrationNumber;
  let nextNormalized = vehicle.normalizedRegistration;
  if (data.registrationNumber !== undefined) {
    nextPlate = String(data.registrationNumber).trim();
    nextNormalized = normalizePlate(nextPlate);
    if (!nextNormalized) {
      throw new ApiError(400, 'Registration number is not recognizable (check plate letters/numbers)');
    }
    if (nextNormalized !== vehicle.normalizedRegistration) {
      const duplicate = await Vehicle.findOne({
        _id: { $ne: vehicle._id },
        normalizedRegistration: nextNormalized,
        ...(await garageScopeFilter(vehicle.garage || garageId)),
      }).select('_id registrationNumber');
      if (duplicate) {
        throw new ApiError(409, `Vehicle ${duplicate.registrationNumber} is already registered`);
      }
    }
  }

  let nextCustomerId = vehicle.customer;
  if (data.customerId !== undefined) {
    const customerFilter = {
      _id: data.customerId,
      ...(await garageScopeFilter(vehicle.garage || garageId)),
    };
    const customer = await Customer.findOne(customerFilter).select('_id');
    if (!customer) throw new ApiError(404, 'Customer not found');
    nextCustomerId = customer._id;
  }

  vehicle.registrationNumber = nextPlate;
  vehicle.normalizedRegistration = nextNormalized;
  if (data.type !== undefined) vehicle.type = data.type;
  if (data.make !== undefined) vehicle.make = data.make || '';
  if (data.model !== undefined) vehicle.model = data.model || '';
  if (data.color !== undefined) vehicle.color = data.color || '';
  if (data.year !== undefined) vehicle.year = data.year || undefined;
  vehicle.customer = nextCustomerId;

  try {
    await vehicle.save();
  } catch (err) {
    if (err.code === 11000) {
      throw new ApiError(409, `Vehicle ${nextPlate} is already registered`);
    }
    throw err;
  }

  return enrichVehicle(await vehicle.populate('customer'));
}

module.exports = { registerVehicle, searchVehicles, getVehicleById, updateVehicle, enrichVehicle };
