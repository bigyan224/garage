require('dotenv').config();
const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');

connectDB(config.mongoUri)
  .then(() => {
    app.listen(config.port, () => {
      console.log(`Garage backend listening on port ${config.port} (${config.env})`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
