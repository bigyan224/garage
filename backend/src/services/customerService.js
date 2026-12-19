const Customer = require('../models/Customer');
const ApiError = require('../utils/ApiError');
const { normalizeNepalPhone } = require('../utils/normalizePhone');

async function createCustomer(data, garageId) {
  const { customer, created } = await findOrCreateByPhone(data, garageId);
  return { customer, created };
}

// Same phone number = same customer *within a garage* (customers are
// per-garage records: the same person may visit two shops).
const { garageFilter } = require('./scope');

async function findOrCreateByPhone(data, garageId) {
  if (!data || !data.name || !data.phone) {
    throw new ApiError(400, 'Customer name and phone are required');
  }
  const phone = normalizeNepalPhone(data.phone);
  const scope = garageId ? await garageFilter({ garageId }) : {};
  const existing = await Customer.findOne({ ...scope, phone });
  if (existing) return { customer: existing, created: false };

  const customer = await Customer.create({
    garage: garageId || undefined,
    name: data.name,
    phone: data.phone,
    address: data.address || '',
    notes: data.notes || '',
  });
  return { customer, created: true };
}

async function listCustomers(search, garageId) {
  const base = garageId ? await garageFilter({ garageId }) : {};
  let filter = base;
  if (search) {
    const phone = normalizeNepalPhone(search);
    filter = { $and: [base, { $or: [{ name: new RegExp(escapeRegExp(search), 'i') }, { phone }] }] };
  }
  return Customer.find(filter).sort({ name: 1 }).limit(50);
}

async function getCustomerById(id, garageId) {
  const base = garageId ? await garageFilter({ garageId }) : {};
  const filter = { _id: id, ...base };
  const customer = await Customer.findOne(filter);
  if (!customer) throw new ApiError(404, 'Customer not found');
  return customer;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { createCustomer, findOrCreateByPhone, listCustomers, getCustomerById, escapeRegExp };
