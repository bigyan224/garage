const express = require('express');
const cors = require('cors');
const config = require('./config');
const healthRoutes = require('./routes/healthRoutes');
const customerRoutes = require('./routes/customerRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const statsRoutes = require('./routes/statsRoutes');
const recentServiceRoutes = require('./routes/recentServiceRoutes');
const reportsRoutes = require('./routes/reportsRoutes');
const duesRoutes = require('./routes/duesRoutes');
const syncRoutes = require('./routes/syncRoutes');
const saleRoutes = require('./routes/saleRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const { transactionsRouter, remindersRouter, activeServicesRouter } = require('./routes/homeRoutes');
const garageRoutes = require('./routes/garageRoutes');
const authRoutes = require('./routes/authRoutes');
const garageScope = require('./middleware/garageScope');
const subscriptionGate = require('./middleware/subscriptionGate');
const adminRoutes = require('./routes/adminRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));
app.use(express.json());

// Tenant scope must run before routes: header x-garage-id, else default garage.
app.use(garageScope);
const requireAuth = require('./middleware/requireAuth');
app.use(requireAuth);
// Trial/plan enforcement for signed-in accounts (402 + lock payload).
app.use(subscriptionGate);

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/vehicles', vehicleRoutes);
app.use('/api/v1/stats', statsRoutes);
app.use('/api/v1/service-records', recentServiceRoutes);
app.use('/api/v1/service-records', activeServicesRouter);
app.use('/api/v1/sales', saleRoutes);
app.use('/api/v1/expenses', expenseRoutes);
app.use('/api/v1/transactions', transactionsRouter);
app.use('/api/v1/reminders', remindersRouter);
app.use('/api/v1/reports', reportsRoutes);
app.use('/api/v1/dues', duesRoutes);
app.use('/api/v1/sync', syncRoutes);
app.use('/api/v1/garages', garageRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
