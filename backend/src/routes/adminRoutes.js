const express = require('express');
const adminController = require('../controllers/adminController');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

// Email + password login (issues the admin token) — before the gate.
router.post('/login', adminAuth.adminLogin);

router.use(adminAuth);
router.get('/me', adminController.me);
router.get('/overview', adminController.overview);
router.get('/renewals', adminController.renewals);
router.get('/analytics/daily', adminController.daily);

router.get('/garages', adminController.listGarages);
router.get('/garages/:id', adminController.getGarage);
router.patch('/garages/:id/plan', adminController.updatePlan);
router.patch('/garages/:id', adminController.updateGarage);
router.delete('/garages/:id', adminController.deleteGarage);
router.get('/garages/:id/records', adminController.listRecords);

router.get('/payments', adminController.listPayments);
router.post('/payments', adminController.recordPayment);
router.delete('/payments/:id', adminController.deletePayment);

module.exports = router;
