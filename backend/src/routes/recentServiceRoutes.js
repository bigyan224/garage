const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const serviceRecordService = require('../services/serviceRecordService');

const router = express.Router();

router.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const serviceRecords = await serviceRecordService.listRecentServiceRecords(req.query.limit, req.garageId);
    res.json({ success: true, data: { serviceRecords } });
  })
);

module.exports = router;
