const ApiError = require('../utils/ApiError');
const { subscriptionPayload } = require('../services/subscriptionService');

// Subscription gate (store-pos 402 pattern): after auth resolves the
// signed-in user's garage, refuse every data route once the trial/plan
// has ended or the garage was suspended by the admin. The mobile app
// turns this into the full-screen lock (support call/WhatsApp); data is
// never deleted, access resumes the moment the admin extends the plan.
const EXEMPT_EXACT = new Set([
  '/api/v1/health',
  '/api/v1/auth/me',
  // Lock-screen "+1 day" grace extension — the way out of the lock.
  '/api/v1/auth/grace-extend',
  // Terms acceptance must work even while locked (legal record first).
  '/api/v1/auth/accept-terms',
  // Presence heartbeat: admin must see a locked garage's phone activity.
  '/api/v1/auth/heartbeat',
  '/api/v1/garages',
]);
const EXEMPT_PREFIXES = ['/api/v1/health/', '/api/v1/admin'];

function isExempt(req) {
  if (EXEMPT_EXACT.has(req.path)) return true;
  if (EXEMPT_PREFIXES.some((p) => req.path.startsWith(p))) return true;
  // GET /garages/:id reads nothing sensitive, but writes (rename) must
  // stay locked — only reads are exempt.
  if (req.method === 'GET' && req.path.startsWith('/api/v1/garages/')) return true;
  return false;
}

function subscriptionGate(req, res, next) {
  if (isExempt(req)) return next();
  // Header-tenant dev/test mode has no authenticated garage — the gate
  // only applies to signed-in accounts (req.user set by requireAuth).
  if (!req.user || !req.garage) return next();

  const subscription = subscriptionPayload(req.garage, { clerkId: req.user.clerkId });
  req.subscription = subscription;
  if (!subscription.locked) return next();

  const err = new ApiError(
    402,
    subscription.suspended
      ? 'This garage has been suspended. Contact support to restore access.'
      : 'Your free trial or plan has ended. Contact support to renew.'
  );
  err.code = 'SUBSCRIPTION_LOCKED';
  err.subscription = subscription;
  return next(err);
}

module.exports = subscriptionGate;
