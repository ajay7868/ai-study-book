require('dotenv').config();

const validateEnv = require('./src/config/env');
const connectDB = require('./src/config/db');
const app = require('./src/app');

// Validate environment variables
validateEnv();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  });
};

startServer();
