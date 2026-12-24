const ApiError = require('../utils/ApiError');

// Central error format: { success: false, message }
// Maps Mongoose/Express errors to clean HTTP responses for the mobile app.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let message = 'Internal server error';

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors)[0].message;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    message = `Already exists: ${field} must be unique`;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  }

  if (statusCode === 500) console.error(err);
  // Locked-plan errors carry a machine-readable code + the subscription
  // payload so the mobile app can show its lock screen immediately.
  const extra = {};
  if (err.code) extra.code = err.code;
  if (err.subscription) extra.subscription = err.subscription;
  res.status(statusCode).json({ success: false, message, ...extra });
}

module.exports = errorHandler;
