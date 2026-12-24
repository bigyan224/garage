const express = require('express');
const adminController = require('../controllers/adminController');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

router.use(adminAuth);
router.get('/me', adminController.me);
router.get('/garages', adminController.listGarages);
router.get('/garages/:id', adminController.getGarage);
router.patch('/garages/:id/plan', adminController.updatePlan);

module.exports = router;
