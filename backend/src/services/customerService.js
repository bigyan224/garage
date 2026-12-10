const Customer = require('../models/Customer');
const ApiError = require('../utils/ApiError');
const { normalizeNepalPhone } = require('../utils/normalizePhone');

async function createCustomer(data) {
  const { customer, created } = await findOrCreateByPhone(data);
  return { customer, created };
}

// Same phone number = same customer. Garages re-register the phone when a
// customer brings in a second vehicle, so reuse instead of duplicating.
async function findOrCreateByPhone(data) {
  if (!data || !data.name || !data.phone) {
    throw new ApiError(400, 'Customer name and phone are required');
  }
  const phone = normalizeNepalPhone(data.phone);
  const existing = await Customer.findOne({ phone });
  if (existing) return { customer: existing, created: false };

  const customer = await Customer.create({
    name: data.name,
    phone: data.phone,
    address: data.address || '',
    notes: data.notes || '',
  });
  return { customer, created: true };
}

async function listCustomers(search) {
  const filter = {};
  if (search) {
    const phone = normalizeNepalPhone(search);
    filter.$or = [{ name: new RegExp(escapeRegExp(search), 'i') }, { phone }];
  }
  return Customer.find(filter).sort({ name: 1 }).limit(50);
}

async function getCustomerById(id) {
  const customer = await Customer.findById(id);
  if (!customer) throw new ApiError(404, 'Customer not found');
  return customer;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { createCustomer, findOrCreateByPhone, listCustomers, getCustomerById, escapeRegExp };
