// Manual Stage 2 check: node scripts/dbCheck.js
// Connects to Atlas, prints the database name + collections, disconnects.
// Never prints the connection URI.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');

(async () => {
  try {
    const conn = await connectDB(process.env.MONGO_URI);
    const collections = (await conn.connection.db.listCollections().toArray()).map((c) => c.name);
    console.log('Database:', conn.connection.name);
    console.log('Collections:', collections.length ? collections.join(', ') : '(none yet)');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('DB check failed:', err.message);
    process.exit(1);
  }
})();
