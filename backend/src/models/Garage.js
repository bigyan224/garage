const mongoose = require('mongoose');

const garageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2 },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    isDefault: { type: Boolean, default: false },
    // Clerk user who owns this garage (one garage per account in the
    // current single-garage-per-user model). Unique+sparse so legacy
    // garages without an owner are unaffected.
    ownerClerkId: { type: String, unique: true, sparse: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Garage', garageSchema);
