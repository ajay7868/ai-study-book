const mongoose = require('mongoose');

let memoryServer = null;

const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('MONGODB_URI is required in production');
      }

      const allowInMemory = process.env.ALLOW_INMEMORY_DB === 'true';
      if (!allowInMemory) {
        throw new Error(
          'MONGODB_URI is missing. Set MONGODB_URI for persistent DB, or set ALLOW_INMEMORY_DB=true for local ephemeral DB.'
        );
      }

      // Explicit local fallback: in-memory MongoDB for developer convenience.
      const { MongoMemoryServer } = require('mongodb-memory-server');
      if (!memoryServer) {
        memoryServer = await MongoMemoryServer.create({
          instance: { ip: '127.0.0.1' },
        });
      }
      process.env.MONGODB_URI = memoryServer.getUri();
      console.warn(`[DB] Started in-memory MongoDB at ${process.env.MONGODB_URI}`);
    }

    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
