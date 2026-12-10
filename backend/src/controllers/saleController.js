const asyncHandler = require('../utils/asyncHandler');
const saleService = require('../services/saleService');

const createSale = asyncHandler(async (req, res) => {
  const sale = await saleService.createSale(req.body);
  res.status(201).json({ success: true, data: { sale } });
});

const listSales = asyncHandler(async (req, res) => {
  const sales = await saleService.listSales(req.query.limit);
  res.json({ success: true, data: { sales } });
});

const updateSale = asyncHandler(async (req, res) => {
  const sale = await saleService.updateSale(req.params.id, req.body);
  res.json({ success: true, data: { sale } });
});

module.exports = { createSale, listSales, updateSale };
