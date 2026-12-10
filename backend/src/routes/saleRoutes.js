const express = require('express');
const saleController = require('../controllers/saleController');

const router = express.Router();

router.post('/', saleController.createSale);
router.get('/', saleController.listSales);
router.patch('/:id', saleController.updateSale);

module.exports = router;
