const { jwtVerify, createRemoteJWKSet } = require('jose');
const ApiError = require('../utils/ApiError');
const { getOrProvisionUser } = require('../services/authService');

// Supabase Auth (migrated from Clerk for Play Store release — no
// custom domain required). Access tokens are ES256 JWTs verified
// against the project's JWKS. Phone clocks drift, so allow 2 minutes
// of leeway (tokens live ~1h, refreshed by the client).
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const JWKS_URL = SUPABASE_URL ? `${SUPABASE_URL}/auth/v1/.well-known/jwks.json` : null;
const JWKS = JWKS_URL ? createRemoteJWKSet(new URL(JWKS_URL), { cacheMaxAge: 10 * 60 * 1000 }) : null;
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function authConfigured() {
  return Boolean(SUPABASE_URL && JWKS);
}

async function verifySupabaseToken(token) {
  if (!JWKS) return null;
  const { payload } = await jwtVerify(token, JWKS, {
    algorithms: ['ES256'],
    issuer: `${SUPABASE_URL}/auth/v1`,
    audience: 'authenticated',
    clockTolerance: 120,
  });
  if (!payload.sub) return null;
  return {
    userId: payload.sub,
    email: payload.email || '',
    name:
      payload.user_metadata?.full_name ||
      payload.user_metadata?.name ||
      payload.email?.split('@')[0] ||
      '',
  };
}

// Auth + tenant resolution. Rules (fail-safe by design):
//  - Valid Supabase token -> garage comes ONLY from the DB user mapping
//    (keyed by the token's `sub`). Any x-garage-id header is IGNORED
//    (tokens always win), so a stale/forged header can never move data
//    into another garage.
//  - No/invalid token -> refused (401) when Supabase is configured,
//    except the explicit ALLOW_HEADER_TENANT=1 dev/test escape hatch.
//    This closes the leak where a signed-out client synced device work
//    into the default garage.
//  - No Supabase URL configured (legacy tests) -> header/default tenancy.
async function requireAuth(req, res, next) {
  // This middleware is mounted at the app root, so req.path is the full
  // path (/api/v1/health), not the router-local path (/).
  if (req.path === '/api/v1/health' || req.path.startsWith('/api/v1/health/')) return next();
  // Admin API authenticates itself (email/password token or admin key).
  if (req.path.startsWith('/api/v1/admin')) return next();

  if (!authConfigured()) return next();

  let auth = null;
  const header = req.header('authorization') || '';
  if (header.startsWith('Bearer ')) {
    try {
      auth = await verifySupabaseToken(header.slice('Bearer '.length).trim());
    } catch {
      auth = null; // expired/invalid -> treated as signed out below
    }
  }

  if (!auth) {
    const isWrite = WRITE_METHODS.has(req.method);
    const headerOk = process.env.ALLOW_HEADER_TENANT === '1';
    // Fail closed whenever Supabase signing is configured: tokenless
    // reads and writes are refused except via the explicit dev/test
    // escape hatch.
    if (isWrite && !headerOk) {
      return next(new ApiError(401, 'Sign in required to save changes'));
    }
    if (headerOk) return next();
    return next(new ApiError(401, isWrite ? 'Sign in required to save changes' : 'Sign in required'));
  }

  try {
    // Provision-or-fetch (idempotent): first signed-in request creates
    // the DB user (by Supabase id) + their unique garage; later
    // requests just load them. Self-heals pre-provisioning accounts too.
    const { user, garage } = await getOrProvisionUser(auth.userId, { email: auth.email, name: auth.name });
    req.user = user;
    req.garageId = user.garageId; // token mapping wins; header ignored
    req.garage = garage;
    return next();
  } catch (e) {
    return next(e);
  }
}

module.exports = requireAuth;
module.exports.authConfigured = authConfigured;
module.exports.verifySupabaseToken = verifySupabaseToken;
