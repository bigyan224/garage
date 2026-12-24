const { clerkMiddleware, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const { getOrProvisionUser } = require('../services/authService');

// clockSkewInMs: phone clocks commonly drift 30-120s; Clerk's default 5s
// tolerance turns that into permanent 401s. 2 minutes of leeway is
// standard practice and does not weaken auth (tokens live ~60s).
// (Adopted from store-pos auth middleware, which documented this live.)
const clerkAuth = clerkMiddleware({ clockSkewInMs: 2 * 60 * 1000 });
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Auth + tenant resolution. Rules (fail-safe by design):
//  - Valid Clerk token  -> garage comes ONLY from the DB user mapping.
//    Any x-garage-id header is IGNORED (tokens always win), so a stale
//    or forged header can never move data into another garage.
//  - No/invalid token  -> refused (401) when a secret key is configured,
//    except the explicit ALLOW_HEADER_TENANT=1 dev/test escape hatch.
//    This closes the leak where a signed-out client synced device work
//    into the default garage.
//  - No secret key configured (legacy tests) -> header/default tenancy.
async function requireAuth(req, res, next) {
  // This middleware is mounted at the app root, so req.path is the full
  // path (/api/v1/health), not the router-local path (/).
  if (req.path === '/api/v1/health' || req.path.startsWith('/api/v1/health/')) return next();
  // Admin API + admin page authenticate themselves (admin key or an
  // allow-listed Clerk admin) — never the mobile-user gate.
  if (req.path === '/admin' || req.path.startsWith('/api/v1/admin')) return next();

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
      // Fail closed whenever Clerk is configured: tokenless reads and
      // writes are refused except via the explicit dev/test escape
      // hatch. (Previously REQUIRE_AUTH unset also opened reads, which
      // could expose default-garage data when Render env was incomplete.)
      if (isWrite && !headerOk) {
        return next(new ApiError(401, 'Sign in required to save changes'));
      }
      if (headerOk) {
        return next();
      }
      return next(new ApiError(401, isWrite ? 'Sign in required to save changes' : 'Sign in required'));
    }

    try {
      // Provision-or-fetch (idempotent): first signed-in request creates
      // the DB user (by Clerk id) + their unique garage; later requests
      // just load them. Self-heals pre-provisioning accounts too.
      const { user, garage } = await getOrProvisionUser(auth.userId);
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
