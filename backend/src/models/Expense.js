const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', index: true },
    clientId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'Other' },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => v > 0,
        message: 'Amount must be greater than zero',
      },
    }, // NPR
    date: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

expenseSchema.index({ date: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
