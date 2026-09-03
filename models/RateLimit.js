const mongoose = require('mongoose');

/**
 * Mongo-backed request counter.
 *
 * Deliberately not in-memory: on Vercel each invocation may run in a different
 * container, so an in-process counter resets constantly and enforces nothing.
 * The TTL index expires windows automatically, so nothing needs sweeping.
 */
const rateLimitSchema = new mongoose.Schema({
  key: { type: String, required: true, index: true }, // e.g. "chat:1.2.3.4"
  count: { type: Number, default: 0 },
  // TTL anchor — Mongo removes the document once this passes.
  expiresAt: { type: Date, required: true },
});

rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
rateLimitSchema.index({ key: 1, expiresAt: 1 });

module.exports = mongoose.model('RateLimit', rateLimitSchema);
