const { clerkMiddleware, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const Garage = require('../models/Garage');
const { ensureDefaultGarage } = require('../services/garageService');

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
        // First sign-in: every account gets its OWN garage. The default
        // garage (legacy single-shop data incl. seed/demo records) is
        // claimed ONLY by the account whose clerkId matches
        // DEFAULT_GARAGE_OWNER_ID — everyone else starts empty, so demo
        // data can never leak into another account's shop.
        const claimed = process.env.DEFAULT_GARAGE_OWNER_ID === auth.userId;
        const garage = claimed
          ? await ensureDefaultGarage()
          : await Garage.create({ name: 'My Garage', isDefault: false });
        user = await User.create({
          clerkId: auth.userId,
          garageId: garage._id,
          role: 'owner',
        });
      }
      req.user = user;
      req.garageId = user.garageId; // token mapping wins; header ignored
      return next();
    } catch (e) {
      return next(e);
    }
  });
}

module.exports = requireAuth;
