/**
 * Shared MongoDB connection for CLI scripts (seed, migrations).
 * Requires a non-empty MONGODB_URI. The in-memory DB used when the server
 * runs with ALLOW_INMEMORY_DB=true (and no URI) exists only inside that
 * server process — a separate Node script cannot connect to it.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/db');

function requireMongoUri() {
  const uri = process.env.MONGODB_URI && String(process.env.MONGODB_URI).trim();
  if (!uri) {
    console.error(
      '[seed] MONGODB_URI is not set in server/.env.\n\n' +
        'Seed and migration scripts need a persistent MongoDB URI (the same one the app uses).\n' +
        'Add to server/.env, for example:\n\n' +
        '  MONGODB_URI=mongodb://localhost:27017/studywithpathshala\n\n' +
        'If you use ALLOW_INMEMORY_DB=true without MONGODB_URI, data exists only inside the\n' +
        'running server — set MONGODB_URI, then run this script again.\n'
    );
    process.exit(1);
  }
}

async function connectForScript() {
  requireMongoUri();
  await connectDB();
}

async function disconnectScript() {
  await mongoose.disconnect();
}

module.exports = { requireMongoUri, connectForScript, disconnectScript };
