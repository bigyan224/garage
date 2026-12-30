const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.get('/me', authController.getMe);
router.post('/grace-extend', authController.graceExtend);
router.post('/accept-terms', authController.acceptTerms);
router.post('/heartbeat', authController.heartbeat);

module.exports = router;
