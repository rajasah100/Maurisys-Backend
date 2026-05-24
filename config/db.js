const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

// Cache connection across serverless function invocations.
// Vercel reuses the Node.js process between calls, so we avoid
// reconnecting on every request (which would exhaust Atlas connections).
let cached = global._mongoose;
if (!cached) {
  cached = global._mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not defined in environment variables');
    }
    cached.promise = mongoose
      .connect(process.env.MONGO_URI, {
        bufferCommands: false,
      })
      .then((mongooseInstance) => {
        console.log(`MongoDB Connected: ${mongooseInstance.connection.host}`);
        return mongooseInstance;
      })
      .catch((error) => {
        cached.promise = null;
        console.error(`Database Error: ${error.message}`);
        throw error;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
};

module.exports = connectDB;