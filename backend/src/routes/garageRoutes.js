const express = require('express');
const garageController = require('../controllers/garageController');

const router = express.Router();

router.get('/default', garageController.getDefaultGarage);
router.get('/', garageController.listGarages);
router.patch('/:id', garageController.renameGarage);

module.exports = router;
