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
    // Plan (store-pos pattern, computed server-side in subscriptionService):
    // new garages get a free trial ending at trialEndsAt; paid time lives
    // in subscriptionEndsAt; suspended is the admin kill-switch. Data is
    // never deleted on expiry — the API just stops serving it (402).
    trialEndsAt: { type: Date, default: null },
    subscriptionEndsAt: { type: Date, default: null },
    suspended: { type: Boolean, default: false },
    // Self-service grace days claimed from the lock screen after expiry
    // (capped in subscriptionService). Reset whenever the admin
    // extends/renews the plan.
    graceDaysUsed: { type: Number, default: 0, min: 0 },
    // Terms acceptance (versioned; legal gate in the app). null = never
    // accepted -> first-run checkbox screen shows before the app opens.
    termsAcceptedVersion: { type: Number, default: null },
    termsAcceptedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Garage', garageSchema);
