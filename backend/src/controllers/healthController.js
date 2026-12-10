const mongoose = require('mongoose');
const { formatBs } = require('../utils/nepalDate');

function getHealth(req, res) {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'garage-backend',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      todayBS: formatBs(new Date()).bsString,
      // Nepal time (Asia/Kathmandu, UTC+05:45).
      serverTimeNP: new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kathmandu',
        dateStyle: 'full',
        timeStyle: 'medium',
      }).format(new Date()),
    },
  });
}

module.exports = { getHealth };
