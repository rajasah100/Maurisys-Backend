const RateLimit = require('../models/RateLimit');

/**
 * Request limiting backed by MongoDB.
 *
 * The chat endpoint is unauthenticated and spends money on every request, so it
 * is a cost-DoS target. Two kinds of limit are needed and they defend different
 * things:
 *
 *   per-IP    stops one visitor monopolising or abusing the bot
 *   global    protects the shared upstream quota (Gemini's free tier allows
 *             15 requests/minute for the entire project, and one message costs
 *             ~2 of them). Per-IP limits cannot protect a shared resource:
 *             enough distinct visitors, each well inside their own allowance,
 *             will still exhaust it. The global limiter is what turns that
 *             into an honest "busy, try shortly" instead of an upstream 429.
 *
 * Counters use a single atomic findOneAndUpdate (upsert + $inc) so concurrent
 * serverless invocations cannot race past the limit, and a TTL index expires
 * windows without any sweeping.
 */

/**
 * Best-effort client IP.
 *
 * X-Forwarded-For is client-supplied and therefore spoofable: an attacker who
 * rotates a fake value per request looks like a new visitor every time and
 * never trips a per-IP limit. Platform-set headers come first because the edge
 * writes them and a client cannot forge them; the raw XFF is only a local-dev
 * fallback.
 */
const clientIp = (req) =>
  req.headers['x-vercel-forwarded-for'] ||
  req.headers['x-real-ip'] ||
  (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
  req.socket?.remoteAddress ||
  'unknown';

const rateLimit = ({ name, max, windowSeconds, message, scope = 'ip' }) => async (
  req,
  res,
  next
) => {
  try {
    const key = scope === 'global' ? `${name}:global` : `${name}:${clientIp(req)}`;
    const now = new Date();

    const doc = await RateLimit.findOneAndUpdate(
      { key, expiresAt: { $gt: now } },
      {
        $inc: { count: 1 },
        $setOnInsert: {
          key,
          expiresAt: new Date(now.getTime() + windowSeconds * 1000),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    if (doc.count > max) {
      const retryAfter = Math.max(1, Math.ceil((doc.expiresAt - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      // 503 for a shared-capacity limit (nothing the visitor did wrong),
      // 429 when this particular caller is sending too much.
      return res.status(scope === 'global' ? 503 : 429).json({
        success: false,
        message:
          message || `Too many requests. Please try again in ${retryAfter}s.`,
      });
    }

    next();
  } catch (error) {
    // A limiter outage must not take the endpoint down, but it also must not
    // silently disable protection — log loudly and allow the request through.
    console.error('Rate limiter error (allowing request):', error.message);
    next();
  }
};

module.exports = { rateLimit, clientIp };
