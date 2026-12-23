const { clerkMiddleware, clerkClient, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const { ensureDefaultGarage, getOrCreateGarageForUser } = require('../services/garageService');

const clerkAuth = clerkMiddleware();
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Auth + tenant resolution. Rules (fail-safe by design):
//  - Valid Clerk token  -> garage comes ONLY from the DB user mapping.
//    Any x-garage-id header is IGNORED (tokens always win), so a stale
//    or forged header can never move data into another garage.
//  - No/invalid token  -> reads follow the header only when
//    ALLOW_HEADER_TENANT=1 (tests/dev); writes are ALWAYS refused (401)
//    when a secret key is configured. This closes the leak where a
//    signed-out client synced device work into the default garage.
//  - No secret key configured (legacy tests) -> header/default tenancy.
async function requireAuth(req, res, next) {
  if (req.path === '/health' || req.path.startsWith('/health')) return next();

  const hasSecret = Boolean(process.env.CLERK_SECRET_KEY);
  if (!hasSecret) return next();

  return clerkAuth(req, res, async (err) => {
    if (err) return next(err);
    let auth;
    try {
      auth = getAuth(req);
    } catch {
      auth = null;
    }

    if (!auth || !auth.userId) {
      const isWrite = WRITE_METHODS.has(req.method);
      const headerOk = process.env.ALLOW_HEADER_TENANT === '1';
      // Writes without a token are refused — EXCEPT the explicit dev/test
      // escape hatch (ALLOW_HEADER_TENANT=1), never via a bare header.
      if (isWrite && !headerOk) {
        return next(new ApiError(401, 'Sign in required to save changes'));
      }
      if (headerOk || process.env.REQUIRE_AUTH !== '1') {
        return next();
      }
      return next(new ApiError(401, 'Sign in required'));
    }

    try {
      let user = await User.findOne({ clerkId: auth.userId });
      if (!user) {
        // First sign-in: every account gets its OWN unique garage.
        // The legacy default garage is claimed ONLY by the account
        // whose clerkId matches DEFAULT_GARAGE_OWNER_ID — everyone
        // else starts empty, so data can never leak between accounts.
        // Garage identity is the unique ownerClerkId, never the name:
        // two users may both have a garage called "My Garage".
        const claimed = process.env.DEFAULT_GARAGE_OWNER_ID === auth.userId;
        let email = '';
        let name = '';
        try {
          const clerkUser = await clerkClient().users.getUser(auth.userId);
          email = clerkUser?.primaryEmailAddress?.emailAddress || '';
          name = clerkUser?.fullName || '';
        } catch {
          // Non-fatal: fall back to a generic garage name.
        }
        const garage = claimed
          ? await ensureDefaultGarage()
          : await getOrCreateGarageForUser(auth.userId, { email, name });
        user = await User.create({
          clerkId: auth.userId,
          email,
          name,
          garageId: garage._id,
          role: 'owner',
        });
      }
      // Self-heal users provisioned before ownerClerkId existed (their
      // garage has no owner yet, so /auth/me returned garage:null and
      // the mobile rename UI dead-ended on "…"). Claiming is safe: the
      // indexed unique ownerClerkId makes double-claims impossible,
      // and migration here never overwrites an existing owner.
      let garage = await Garage.findById(user.garageId);
      if (!garage) {
        garage = await getOrCreateGarageForUser(auth.userId, {
          email: user.email,
          name: user.name,
        });
        user.garageId = garage._id;
        await user.save();
      } else if (!garage.ownerClerkId) {
        try {
          await Garage.updateOne(
            { _id: garage._id, ownerClerkId: { $exists: false } },
            { $set: { ownerClerkId: auth.userId } }
          );
          garage.ownerClerkId = auth.userId;
        } catch {
          // Lost a claim race: the (single) owner is authoritative.
        }
      }
      req.user = user;
      req.garageId = user.garageId; // token mapping wins; header ignored
      req.garage = garage;
      return next();
    } catch (e) {
      return next(e);
    }
  });
}

module.exports = requireAuth;
