const express = require('express');
const router = express.Router();
const { chat, reindex, status } = require('../controllers/chatController');
const { protect, adminOnly } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

/**
 * Limits are sized against the upstream ceiling, not picked for feel.
 *
 * Gemini's free tier allows 15 requests/minute for the whole project and one
 * message costs ~2 of them (condense + generate), so the site can serve roughly
 * 7 messages/minute in total. Every per-IP allowance below therefore sits well
 * under that, and the global limiter enforces the site-wide ceiling.
 *
 * If you enable billing on the Google project, raise GLOBAL_PER_MINUTE first —
 * it is the binding constraint, not the per-IP numbers.
 *
 * These numbers assume Gemini. If LLM_PROVIDER points chat at another vendor
 * (services/rag/chatModel.js), recompute them against that vendor's quota
 * before deploying — the per-minute global limiter below is sized for 15 rpm.
 */

// --- per visitor ---
const burst = rateLimit({
  name: 'chat-burst',
  max: 3,
  windowSeconds: 30,
  message: 'You are sending messages too quickly. Please wait a moment.',
});

const hourly = rateLimit({
  name: 'chat-hourly',
  max: 30,
  windowSeconds: 3600,
  message:
    'Message limit reached for this hour. Please try again later, or use the contact form at /contact.',
});

const daily = rateLimit({
  name: 'chat-daily',
  max: 100,
  windowSeconds: 86400,
  message:
    'Daily message limit reached. Please use the contact form at /contact and the team will help directly.',
});

// --- site-wide, protecting the shared Gemini quota ---
const globalPerMinute = rateLimit({
  name: 'chat-global-minute',
  scope: 'global',
  max: 6,
  windowSeconds: 60,
  message: 'The assistant is busy right now. Please try again in a few seconds.',
});

// Cost ceiling. Harmless on the free tier (the per-minute limit binds first),
// but it is what stops a bad day becoming a bad bill once billing is enabled.
const globalPerDay = rateLimit({
  name: 'chat-global-day',
  scope: 'global',
  max: 2000,
  windowSeconds: 86400,
  message:
    'The assistant has reached its daily limit. Please use the contact form at /contact.',
});

// Per-IP first: an abusive caller is rejected without consuming global budget.
router.post('/', burst, hourly, daily, globalPerMinute, globalPerDay, chat);

router.post('/reindex', protect, adminOnly, reindex);
router.get('/status', protect, adminOnly, status);

module.exports = router;
