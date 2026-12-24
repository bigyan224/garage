const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.get('/me', authController.getMe);
router.post('/grace-extend', authController.graceExtend);

module.exports = router;
