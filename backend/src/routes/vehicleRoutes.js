const express = require('express');
const vehicleController = require('../controllers/vehicleController');
const serviceRecordRoutes = require('./serviceRecordRoutes');

const router = express.Router();

router.post('/', vehicleController.registerVehicle);
router.get('/', vehicleController.searchVehicles);
router.get('/:id', vehicleController.getVehicleById);
router.patch('/:id', vehicleController.updateVehicle);
router.use('/:vehicleId/service-records', serviceRecordRoutes);

module.exports = router;
