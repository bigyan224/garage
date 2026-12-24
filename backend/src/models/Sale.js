const mongoose = require('mongoose');

// Quick Sale: a counter sale without a service visit (part/accessory sold
// over the counter). Optionally linked to customer name/phone.
const saleSchema = new mongoose.Schema(
  {
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', index: true },
    clientId: { type: String, unique: true, sparse: true },
    // Optional: mechanics often record a counter sale by amount only.
    itemName: { type: String, trim: true, default: '' },
    quantity: { type: Number, default: 1, min: 0 },
    unitPrice: { type: Number, default: 0, min: 0 }, // NPR
    totalCost: { type: Number, default: 0, min: 0 }, // computed: qty x price
    amountPaid: {
      type: Number,
      min: 0,
      validate: {
        validator: function (v) {
          return v === undefined || v === null || v <= (this.totalCost || 0);
        },
        message: 'Amount paid cannot exceed total cost',
      },
    },
    lastPaymentDate: { type: Date },
    customerName: { type: String, trim: true, default: '' },
    customerPhone: { type: String, trim: true, default: '' },
    date: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

saleSchema.pre('validate', function () {
  this.totalCost = Math.round((this.quantity || 0) * (this.unitPrice || 0) * 100) / 100;
  if (this.amountPaid === undefined || this.amountPaid === null) {
    this.amountPaid = this.totalCost; // quick sales are paid in full by default
  }
  if (!this.lastPaymentDate && this.amountPaid > 0) {
    this.lastPaymentDate = this.date || new Date();
  }
});

saleSchema.virtual('dueAmount').get(function () {
  return Math.max((this.totalCost || 0) - (this.amountPaid || 0), 0);
});

saleSchema.virtual('paymentStatus').get(function () {
  const due = Math.max((this.totalCost || 0) - (this.amountPaid || 0), 0);
  if (due <= 0) return 'paid';
  if (!this.amountPaid) return 'unpaid';
  return 'partial';
});

saleSchema.index({ date: -1 });

module.exports = mongoose.model('Sale', saleSchema);
