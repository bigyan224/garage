const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const duesService = require('../services/duesService');

const router = express.Router();

router.get(
  '/pending',
  asyncHandler(async (req, res) => {
    const dues = await duesService.listPendingDues();
    res.json({ success: true, data: dues });
  })
);

module.exports = router;
