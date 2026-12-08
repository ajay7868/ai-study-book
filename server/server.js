require('dotenv').config();

const validateEnv = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const { ensureTextIndexes } = require('./src/services/textIndexService');

// Validate environment variables
validateEnv();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  // Rebuilds text indexes created before the language_override fix. Not awaited so a
  // large rebuild doesn't hold up the port; search degrades for that window only.
  ensureTextIndexes().catch((err) => {
    console.error(`[DB] Text index check failed: ${err.message}. Run: npm run db:text-indexes -- --apply`);
  });

  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  });
};

startServer();
