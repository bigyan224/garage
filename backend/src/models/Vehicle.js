const mongoose = require('mongoose');
const { normalizePlate } = require('../utils/normalizePlate');

const vehicleSchema = new mongoose.Schema(
  {
    clientId: { type: String, unique: true, sparse: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', index: true },
    // Plate exactly as the mechanic typed it (both Nepal systems supported).
    registrationNumber: { type: String, required: true, trim: true },
    // Search key: Devanagari/Latin, spacing, case and serial leading zeros
    // all normalized away. Unique - one record per physical plate.
    normalizedRegistration: {
      type: String,
      required: true,
      validate: {
        validator: (v) => normalizePlate(v) === v && v.length >= 5,
        message: 'Registration number is not recognizable (check plate letters/numbers)',
      },
    },
    type: {
      type: String,
      required: true,
      enum: ['motorcycle', 'scooter', 'car'],
    },
    make: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    color: { type: String, trim: true, default: '' },
    // AD calendar year of manufacture, optional.
    year: { type: Number, min: 1950, max: 2100 },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// One physical plate per garage (different garages may share a plate).
vehicleSchema.index({ garage: 1, normalizedRegistration: 1 }, { unique: true, sparse: true });

vehicleSchema.pre('validate', function () {
  if (this.registrationNumber) {
    this.normalizedRegistration = normalizePlate(this.registrationNumber);
  }
});

module.exports = mongoose.model('Vehicle', vehicleSchema);
