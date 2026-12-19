const asyncHandler = require('../utils/asyncHandler');
const serviceRecordService = require('../services/serviceRecordService');

const createServiceRecord = asyncHandler(async (req, res) => {
  const record = await serviceRecordService.createServiceRecord(req.params.vehicleId, req.body, req.garageId);
  res.status(201).json({ success: true, data: { serviceRecord: record } });
});

const listServiceRecords = asyncHandler(async (req, res) => {
  const records = await serviceRecordService.listServiceRecords(
    req.params.vehicleId,
    {
      limit: req.query.limit,
      skip: req.query.skip,
    },
    req.garageId
  );
  res.json({ success: true, data: { serviceRecords: records } });
});

const updateServiceRecord = asyncHandler(async (req, res) => {
  const record = await serviceRecordService.updateServiceRecord(
    req.params.vehicleId,
    req.params.recordId,
    req.body,
    req.garageId
  );
  res.json({ success: true, data: { serviceRecord: record } });
});

const getServiceRecord = asyncHandler(async (req, res) => {
  const record = await serviceRecordService.getServiceRecord(req.params.vehicleId, req.params.recordId, req.garageId);
  res.json({ success: true, data: { serviceRecord: record } });
});

const deleteServiceRecord = asyncHandler(async (req, res) => {
  await serviceRecordService.deleteServiceRecord(req.params.vehicleId, req.params.recordId, req.garageId);
  res.json({ success: true, data: { deleted: true } });
});

module.exports = { createServiceRecord, listServiceRecords, getServiceRecord, updateServiceRecord, deleteServiceRecord };
