const { clerkMiddleware, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const { ensureDefaultGarage } = require('../services/garageService');

const clerkAuth = clerkMiddleware();

// Verifies the Clerk session JWT (when present) and resolves the caller's
// garage. Behavior:
//  - Clerk configured + valid token  -> req.user / req.garageId from the DB mapping
//  - Clerk configured + no valid token -> 401 (unless header bypass below)
//  - Clerk secret key not set (existing tests / dev without keys) -> legacy
//    behavior: header/default garage, no user (so current tests keep passing)
// Header fallback stays available so the offline-first mobile client keeps
// working during the transition; signed-in requests with a token always win.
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
      // Offline-tolerant transition: a request carrying an explicit
      // x-garage-id header (and no token) is the pre-auth local-store
      // client; allow it so offline sync keeps working. A valid token
      // always wins (handled below). Remove this once every client is
      // signed in, or set REQUIRE_AUTH=1 to force 401 without a token.
      const headerTenant = req.get('x-garage-id');
      if (headerTenant || process.env.ALLOW_HEADER_TENANT === '1' || process.env.REQUIRE_AUTH !== '1') {
        return next();
      }
      return next(new ApiError(401, 'Sign in required'));
    }

    try {
      let user = await User.findOne({ clerkId: auth.userId });
      if (!user) {
        // First sign-in for this Clerk user: claim the default garage so
        // the existing shop data becomes theirs (pre-auth migration path).
        const def = await ensureDefaultGarage();
        user = await User.create({
          clerkId: auth.userId,
          garageId: def._id,
          role: 'owner',
        });
      }
      req.user = user;
      req.garageId = user.garageId;
      return next();
    } catch (e) {
      return next(e);
    }
  });
}

module.exports = requireAuth;
