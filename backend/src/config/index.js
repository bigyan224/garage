const config = {
  port: Number(process.env.PORT) || 5000,
  env: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  // Connected in Stage 2.
  mongoUri: process.env.MONGO_URI || '',
  timezone: process.env.TZ || 'Asia/Kathmandu',
};

module.exports = config;
