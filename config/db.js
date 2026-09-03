const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

// On Vercel each function invocation may reuse a warm container but re-run this
// module's importers, so an uncached mongoose.connect() opens a new connection
// per request and eventually exhausts the Atlas connection limit. Cache the
// *promise* (not just the connection) on `global` so concurrent invocations
// during a cold start all await the same in-flight handshake.
let cached = global.__mongoose;
if (!cached) {
  cached = global.__mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn) return cached.conn;

  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not set');
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.MONGO_URI, {
        // Fail fast instead of hanging until the platform kills the invocation.
        serverSelectionTimeoutMS: 10000,
      })
      .then((m) => {
        console.log(`MongoDB Connected: ${m.connection.host}`);
        return m;
      })
      .catch((error) => {
        // Drop the rejected promise so the next request retries rather than
        // resolving the same failure forever.
        cached.promise = null;
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
};

module.exports = connectDB;
