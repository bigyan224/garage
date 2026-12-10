const mongoose = require('mongoose');
const { normalizeNepalPhone, isNepalMobile } = require('../utils/normalizePhone');

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2 },
    phone: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: isNepalMobile,
        message: 'Phone must be a Nepal mobile number (98XXXXXXXX, with or without +977)',
      },
    },
    address: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

customerSchema.pre('validate', function () {
  if (this.phone) this.phone = normalizeNepalPhone(this.phone);
});

customerSchema.index({ phone: 1 });

module.exports = mongoose.model('Customer', customerSchema);
