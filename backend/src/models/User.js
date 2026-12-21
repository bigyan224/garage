const mongoose = require('mongoose');

// Maps a Clerk user to the garage(s) they may access. Pre-auth tenancy
// used the x-garage-id header; with auth, the garage comes from here.
const userSchema = new mongoose.Schema(
  {
    clerkId: { type: String, required: true, unique: true, index: true },
    email: { type: String, trim: true, default: '' },
    name: { type: String, trim: true, default: '' },
    garageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
    role: { type: String, enum: ['owner', 'staff'], default: 'owner' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
