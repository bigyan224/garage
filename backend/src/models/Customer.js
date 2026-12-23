const mongoose = require('mongoose');
const { normalizeNepalPhone, isNepalMobile } = require('../utils/normalizePhone');

const customerSchema = new mongoose.Schema(
  {
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', index: true },
    name: { type: String, required: true, trim: true, minlength: 2 },
    phone: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: isNepalMobile,
        message: 'Phone must be a Nepal mobile number (10 digits starting 96, 97, or 98, with or without +977)',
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

customerSchema.index({ garage: 1, phone: 1 });

module.exports = mongoose.model('Customer', customerSchema);
