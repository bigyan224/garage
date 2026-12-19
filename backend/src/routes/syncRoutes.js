const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const syncService = require('../services/syncService');

const router = express.Router();

router.get(
  '/all',
  asyncHandler(async (req, res) => {
    const data = await syncService.getSyncAll(req.garageId);
    res.json({ success: true, data });
  })
);

module.exports = router;
