const express = require('express');
const serviceRecordController = require('../controllers/serviceRecordController');

// Mounted at /api/v1/vehicles/:vehicleId/service-records (mergeParams keeps vehicleId).
const router = express.Router({ mergeParams: true });

router.post('/', serviceRecordController.createServiceRecord);
router.get('/', serviceRecordController.listServiceRecords);
router.get('/:recordId', serviceRecordController.getServiceRecord);
router.patch('/:recordId', serviceRecordController.updateServiceRecord);
router.delete('/:recordId', serviceRecordController.deleteServiceRecord);

module.exports = router;
