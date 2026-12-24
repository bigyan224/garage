const crypto = require('crypto');
const { clerkMiddleware, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const { isAdminClerk } = require('../services/subscriptionService');

// Admin authentication for /api/v1/admin/*. Two ways in:
//  1. Clerk session whose user id is listed in ADMIN_CLERK_IDS (the
//     admin website signs in with Clerk and sends the session token).
//  2. Break-glass shared key: header `x-admin-key: <ADMIN_API_KEY>`.
// Neither configured -> 500 with setup instructions (never open).
const clerkAuth = clerkMiddleware({ clockSkewInMs: 2 * 60 * 1000 });

function keyMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function adminAuth(req, res, next) {
  const adminKey = process.env.ADMIN_API_KEY;
  if (keyMatches(req.header('x-admin-key'), adminKey)) {
    req.admin = { via: 'key' };
    return next();
  }

  const hasClerk = Boolean(process.env.CLERK_SECRET_KEY);
  const hasAdminIds = Boolean(process.env.ADMIN_CLERK_IDS);
  if (!hasClerk && !adminKey) {
    return next(
      new ApiError(
        500,
        'Admin is not configured. Set ADMIN_CLERK_IDS (your Clerk user id) or ADMIN_API_KEY on the server.'
      )
    );
  }
  if (!hasClerk) return next(new ApiError(401, 'Admin sign-in required'));
  if (!hasAdminIds && !adminKey) {
    return next(new ApiError(500, 'Admin is not configured. Set ADMIN_CLERK_IDS or ADMIN_API_KEY on the server.'));
  }

  return clerkAuth(req, res, (err) => {
    if (err) return next(err);
    let auth = null;
    try {
      auth = getAuth(req);
    } catch {}
    if (auth?.userId && isAdminClerk(auth.userId)) {
      req.admin = { via: 'clerk', clerkId: auth.userId };
      return next();
    }
    return next(new ApiError(auth?.userId ? 403 : 401, 'Admin access required'));
  });
}

module.exports = adminAuth;
