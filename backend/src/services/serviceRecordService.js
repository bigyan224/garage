const ServiceRecord = require('../models/ServiceRecord');
const Vehicle = require('../models/Vehicle');
const ApiError = require('../utils/ApiError');

async function assertVehicleExists(vehicleId) {
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  return vehicle;
}

async function createServiceRecord(vehicleId, data) {
  if (data.clientId) {
    const existing = await ServiceRecord.findOne({ clientId: data.clientId });
    if (existing) return existing;
  }
  await assertVehicleExists(vehicleId);
  const record = await ServiceRecord.create({
    clientId: data.clientId || undefined,
    vehicle: vehicleId,
    serviceDate: data.serviceDate || undefined,
    odometerKm: data.odometerKm,
    customerComplaint: data.customerComplaint || '',
    workPerformed: data.workPerformed || '',
    partsUsed: data.partsUsed || [],
    labourCharge: data.labourCharge || 0,
    status: data.status || undefined,
    amountPaid: data.amountPaid || 0,
    lastPaymentDate: data.amountPaid ? new Date() : undefined,
    // totalCost is deliberately NOT taken from the client; the model
    // recomputes it as parts subtotal + labour on validate.
    notes: data.notes || '',
  });
  return record;
}

async function listServiceRecords(vehicleId, { limit = 50, skip = 0 } = {}) {
  await assertVehicleExists(vehicleId);
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const safeSkip = Math.max(Number(skip) || 0, 0);
  return ServiceRecord.find({ vehicle: vehicleId })
    .sort({ serviceDate: -1, createdAt: -1 })
    .skip(safeSkip)
    .limit(safeLimit);
}

async function listRecentServiceRecords(limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  return ServiceRecord.find()
    .sort({ serviceDate: -1, createdAt: -1 })
    .limit(safeLimit)
    .populate({ path: 'vehicle', populate: { path: 'customer' } });
}

async function listActiveServiceRecords(limit = 20) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  // Legacy records created before the status field existed count as active.
  const records = await ServiceRecord.find({
    $or: [{ status: 'in-progress' }, { status: { $exists: false } }],
  })
    .sort({ serviceDate: -1, createdAt: -1 })
    .limit(safeLimit)
    .populate({ path: 'vehicle', populate: { path: 'customer' } });
  records.forEach((r) => {
    if (!r.status) r.status = 'in-progress';
  });
  return records;
}

async function getServiceRecord(vehicleId, recordId) {
  await assertVehicleExists(vehicleId);
  const record = await ServiceRecord.findOne({ _id: recordId, vehicle: vehicleId });
  if (!record) throw new ApiError(404, 'Service record not found');
  return record;
}

// Mechanic actions from the profile: mark completed / record a payment,
// and correcting mistakes (date, odometer, parts, labour) via Edit.
async function updateServiceRecord(vehicleId, recordId, data) {
  await assertVehicleExists(vehicleId);
  const record = await ServiceRecord.findOne({ _id: recordId, vehicle: vehicleId });
  if (!record) throw new ApiError(404, 'Service record not found');

  if (data.status !== undefined) record.status = data.status;
  if (data.serviceDate !== undefined) record.serviceDate = data.serviceDate;
  if (data.odometerKm !== undefined) record.odometerKm = data.odometerKm;
  if (data.customerComplaint !== undefined) record.customerComplaint = data.customerComplaint;
  if (data.workPerformed !== undefined) record.workPerformed = data.workPerformed;
  if (data.partsUsed !== undefined) record.partsUsed = data.partsUsed;
  if (data.labourCharge !== undefined) record.labourCharge = data.labourCharge;
  if (data.notes !== undefined) record.notes = data.notes;
  if (data.amountPaid !== undefined) {
    if (Number(data.amountPaid) !== Number(record.amountPaid)) {
      record.lastPaymentDate = new Date();
    }
    record.amountPaid = data.amountPaid;
  }
  await record.save();
  return record;
}

async function deleteServiceRecord(vehicleId, recordId) {
  await assertVehicleExists(vehicleId);
  const deleted = await ServiceRecord.findOneAndDelete({ _id: recordId, vehicle: vehicleId });
  if (!deleted) throw new ApiError(404, 'Service record not found');
  return deleted;
}

module.exports = {
  createServiceRecord,
  listServiceRecords,
  listRecentServiceRecords,
  listActiveServiceRecords,
  getServiceRecord,
  updateServiceRecord,
  deleteServiceRecord,
  assertVehicleExists,
};
