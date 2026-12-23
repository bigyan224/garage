const asyncHandler = require('../utils/asyncHandler');
const customerService = require('../services/customerService');

const createCustomer = asyncHandler(async (req, res) => {
  const { customer, created } = await customerService.createCustomer(req.body, req.garageId);
  res.status(created ? 201 : 200).json({ success: true, data: { customer, created } });
});

const listCustomers = asyncHandler(async (req, res) => {
  const customers = await customerService.listCustomers(req.query.search, req.garageId);
  res.json({ success: true, data: { customers } });
});

const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById(req.params.id, req.garageId);
  res.json({ success: true, data: { customer } });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(req.params.id, req.body, req.garageId);
  res.json({ success: true, data: { customer } });
});

module.exports = { createCustomer, listCustomers, getCustomerById, updateCustomer };
