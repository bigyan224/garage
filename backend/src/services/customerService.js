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

async function updateCustomer(id, data, garageId) {
  if (!data || typeof data !== 'object') {
    throw new ApiError(400, 'Customer fields are required');
  }

  const customer = await getCustomerById(id, garageId);
  const phone = data.phone !== undefined ? normalizeNepalPhone(data.phone) : customer.phone;

  if (data.phone !== undefined) {
    const base = garageId ? await garageFilter({ garageId }) : {};
    const duplicate = await Customer.findOne({
      _id: { $ne: customer._id },
      phone,
      ...base,
    }).select('_id');
    if (duplicate) {
      throw new ApiError(409, `Phone ${phone} already belongs to another customer in this garage`);
    }
  }

  if (data.name !== undefined) customer.name = data.name;
  if (data.phone !== undefined) customer.phone = phone;
  if (data.address !== undefined) customer.address = data.address || '';
  if (data.notes !== undefined) customer.notes = data.notes || '';

  await customer.save();
  return customer;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { createCustomer, findOrCreateByPhone, listCustomers, getCustomerById, updateCustomer, escapeRegExp };
