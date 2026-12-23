const express = require('express');
const customerController = require('../controllers/customerController');

const router = express.Router();

router.post('/', customerController.createCustomer);
router.get('/', customerController.listCustomers);
router.get('/:id', customerController.getCustomerById);
router.patch('/:id', customerController.updateCustomer);

module.exports = router;
