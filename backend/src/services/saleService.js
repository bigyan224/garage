const Sale = require('../models/Sale');
const ApiError = require('../utils/ApiError');

const { garageFilter } = require('./scope');

async function gf(garageId) {
  return garageId ? garageFilter({ garageId }) : {};
}

async function createSale(data, garageId) {
  if (data.clientId) {
    const existing = await Sale.findOne({ clientId: data.clientId });
    if (existing) return existing;
  }
  return Sale.create({
    garage: garageId || undefined,
    clientId: data.clientId || undefined,
    itemName: data.itemName || '',
    quantity: data.quantity || 1,
    unitPrice: data.unitPrice || 0,
    amountPaid: data.amountPaid, // undefined -> defaults to full total in model
    customerName: data.customerName || '',
    customerPhone: data.customerPhone || '',
    date: data.date || undefined,
    notes: data.notes || '',
  });
}

async function listSales(limit = 20, garageId) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  return Sale.find(await gf(garageId)).sort({ date: -1, createdAt: -1 }).limit(safeLimit);
}

async function updateSale(id, data, garageId) {
  const sale = await Sale.findOne({ _id: id, ...(await gf(garageId)) });
  if (!sale) throw new ApiError(404, 'Sale not found');
  if (data.amountPaid !== undefined) {
    if (Number(data.amountPaid) !== Number(sale.amountPaid)) {
      sale.lastPaymentDate = new Date();
    }
    sale.amountPaid = data.amountPaid;
  }
  await sale.save();
  return sale;
}

module.exports = { createSale, listSales, updateSale };
