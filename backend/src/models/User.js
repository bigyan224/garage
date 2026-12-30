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
    // Device presence for the admin panel (which phone is this account
    // signed in on, when did it last log in / is the app open now?).
    // Written by POST /auth/heartbeat from the signed-in app while it is
    // foregrounded; lastSeenAt within the online window = app open now.
    lastLoginAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: null },
    currentSessionStartedAt: { type: Date, default: null },
    deviceId: { type: String, trim: true, default: '' },
    deviceName: { type: String, trim: true, default: '' },
    devicePlatform: { type: String, trim: true, default: '' },
    deviceOsVersion: { type: String, trim: true, default: '' },
    appVersion: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
