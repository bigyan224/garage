const crypto = require('crypto');
const { clerkMiddleware, getAuth } = require('@clerk/express');
const ApiError = require('../utils/ApiError');
const { isAdminClerk } = require('../services/subscriptionService');

// Admin authentication for /api/v1/admin/*. Primary path: simple
// email + password login (POST /admin/login) issuing a signed admin
// token (7-day JWT, HMAC with ADMIN_JWT_SECRET or the admin password).
// Fallbacks kept: Clerk session for ADMIN_CLERK_IDS users, and the
// break-glass `x-admin-key: <ADMIN_API_KEY>` header.
//
// Credentials come from env (ADMIN_EMAIL / ADMIN_PASSWORD); the
// defaults below are the seller's current login — override them on
// the server (Render env) to change the password without a deploy.
function adminCredentials() {
  return {
    email: process.env.ADMIN_EMAIL || 'bigyanacharya224@gmail.com',
    password: process.env.ADMIN_PASSWORD || 'admin224',
  };
}

function tokenSecret() {
  return process.env.ADMIN_JWT_SECRET || adminCredentials().password;
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function signAdminToken(email) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      role: 'admin',
      email,
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    })
  );
  const sig = crypto.createHmac('sha256', tokenSecret()).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', tokenSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || data.role !== 'admin') return null;
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

function secretEquals(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST /api/v1/admin/login { email, password } -> { token }
function adminLogin(req, res, next) {
  const { email, password } = req.body || {};
  const creds = adminCredentials();
  const emailOk = secretEquals(String(email || '').trim().toLowerCase(), creds.email.toLowerCase());
  const passOk = secretEquals(String(password || ''), creds.password);
  if (!emailOk || !passOk) return next(new ApiError(401, 'Invalid email or password'));
  return res.json({
    success: true,
    data: { token: signAdminToken(creds.email), admin: { email: creds.email } },
  });
}

const clerkAuth = clerkMiddleware({ clockSkewInMs: 2 * 60 * 1000 });

function adminAuth(req, res, next) {
  // Break-glass shared key.
  if (secretEquals(req.header('x-admin-key'), process.env.ADMIN_API_KEY)) {
    req.admin = { via: 'key' };
    return next();
  }

  // Admin token from the email/password login.
  const authHeader = req.header('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const payload = verifyAdminToken(authHeader.slice('Bearer '.length).trim());
    if (payload) {
      req.admin = { via: 'login', email: payload.email };
      return next();
    }
  }

  // Clerk session for allow-listed admin users (legacy fallback).
  const hasClerk = Boolean(process.env.CLERK_SECRET_KEY);
  if (!hasClerk) return next(new ApiError(401, 'Admin sign-in required'));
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
module.exports.adminLogin = adminLogin;
module.exports.signAdminToken = signAdminToken;
module.exports.verifyAdminToken = verifyAdminToken;
module.exports.adminCredentials = adminCredentials;
