const ServiceRecord = require('../models/ServiceRecord');
const { formatBs } = require('../utils/nepalDate');
const { kathmanduTodayRange } = require('./statsService');

// V1 reminder rule: next service is due 90 days after a vehicle's last
// service. "Upcoming" = due within 30 days, plus anything overdue.
const INTERVAL_DAYS = 90;
const UPCOMING_WINDOW_DAYS = 30;
const DAY_MS = 86400000;

const { garageFilter } = require('./scope');

async function listUpcomingReminders(garageId) {
  const records = await ServiceRecord.find(await garageFilter({ garageId }))
    .sort({ serviceDate: -1, createdAt: -1 })
    .populate({ path: 'vehicle', populate: { path: 'customer' } });

  const latestByVehicle = new Map();
  for (const r of records) {
    const vid = String(r.vehicle && r.vehicle._id);
    if (!latestByVehicle.has(vid)) latestByVehicle.set(vid, r);
  }

  const { start: todayStart } = kathmanduTodayRange();
  const horizon = new Date(todayStart.getTime() + UPCOMING_WINDOW_DAYS * DAY_MS);

  const reminders = [];
  for (const record of latestByVehicle.values()) {
    if (!record.vehicle) continue;
    const dueDate = new Date(new Date(record.serviceDate).getTime() + INTERVAL_DAYS * DAY_MS);
    if (dueDate > horizon) continue;
    reminders.push({
      vehicle: record.vehicle,
      lastServiceDate: record.serviceDate,
      lastServiceBS: safeFormat(record.serviceDate),
      dueDate,
      dueBS: safeFormat(dueDate),
      daysRemaining: Math.ceil((dueDate - todayStart) / DAY_MS),
      lastOdometerKm: record.odometerKm,
    });
  }

  return reminders.sort((a, b) => a.dueDate - b.dueDate);
}

function safeFormat(date) {
  try {
    return formatBs(date);
  } catch {
    return null;
  }
}

module.exports = { listUpcomingReminders, INTERVAL_DAYS };
