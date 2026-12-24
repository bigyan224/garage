const mongoose = require('mongoose');

// Admin-recorded plan payments. Recording one optionally extends the
// garage's paid period by the same number of days (single action from
// the admin panel: money in -> plan extended -> ledger row).
const paymentSchema = new mongoose.Schema(
  {
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
    amount: {
      type: Number,
      required: true,
      validate: { validator: (v) => v > 0, message: 'Amount must be greater than zero' },
    },
    daysApplied: { type: Number, default: 0, min: 0 },
    method: { type: String, trim: true, default: 'Cash' },
    note: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: Date.now },
    createdBy: { type: String, trim: true, default: 'admin' },
  },
  { timestamps: true }
);

paymentSchema.index({ paidAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
