const { ask } = require('../services/rag/graph');
const ChatSession = require('../models/ChatSession');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { reindexAll } = require('../services/rag/ingest');

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 12; // 6 exchanges kept for context

// @desc    Send a message to the site assistant
// @route   POST /api/chat
// @access  Public (rate limited)
exports.chat = async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res
        .status(400)
        .json({ success: false, message: 'A message is required' });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message too long (max ${MAX_MESSAGE_LENGTH} characters)`,
      });
    }
    if (!sessionId || typeof sessionId !== 'string' || sessionId.length > 100) {
      return res
        .status(400)
        .json({ success: false, message: 'A valid sessionId is required' });
    }

    // History lives server-side, keyed by the client's session id: a client that
    // sent its own history could inject fake assistant turns to steer the bot.
    const session = await ChatSession.findOne({ sessionId });
    const history = session?.messages?.slice(-MAX_HISTORY_TURNS) || [];

    const result = await ask(message.trim(), history, {
      lastQuote: session?.lastQuote || null,
      leadCaptured: session?.leadCaptured || false,
    });

    const updated = [
      ...history,
      { role: 'user', content: message.trim() },
      { role: 'assistant', content: result.answer },
    ].slice(-MAX_HISTORY_TURNS);

    await ChatSession.findOneAndUpdate(
      { sessionId },
      {
        sessionId,
        messages: updated,
        lastActiveAt: new Date(),
        // Carry the estimate forward so a lead captured a few turns later can
        // be attached to the number the visitor was actually shown.
        ...(result.quote ? { lastQuote: result.quote } : {}),
        ...(result.leadCaptured ? { leadCaptured: true } : {}),
      },
      { upsert: true }
    );

    res.json({
      success: true,
      data: {
        answer: result.answer,
        sources: result.sources,
        grounded: result.grounded,
        quote: result.quote
          ? {
              label: result.quote.label,
              formatted: result.quote.formatted,
              timeline: result.quote.timeline,
              disclaimer: result.quote.disclaimer,
            }
          : null,
        leadCaptured: result.leadCaptured || false,
      },
    });
  } catch (error) {
    console.error('Chat error:', error.message);

    // Google's free tier caps the whole project at 15 requests/minute. Surface
    // that as a distinct, honest message rather than a generic failure — it is
    // a capacity limit, not a bug, and the visitor should just wait.
    if (/quota|429|rate limit/i.test(error.message || '')) {
      const wait = (error.message.match(/retry in ([\d.]+)s/i) || [])[1];
      return res.status(503).json({
        success: false,
        message: wait
          ? `The assistant is busy right now. Please try again in about ${Math.ceil(Number(wait))} seconds.`
          : 'The assistant is busy right now. Please try again in a moment.',
      });
    }

    res.status(500).json({
      success: false,
      message: 'The assistant is unavailable right now. Please try again.',
    });
  }
};

// @desc    Rebuild the knowledge index
// @route   POST /api/chat/reindex
// @access  Admin
exports.reindex = async (req, res) => {
  try {
    const result = await reindexAll();
    res.json({
      success: true,
      message: `Indexed ${result.chunks} chunks`,
      data: result,
    });
  } catch (error) {
    console.error('Reindex error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Index status for the admin dashboard
// @route   GET /api/chat/status
// @access  Admin
exports.status = async (req, res) => {
  try {
    const count = await KnowledgeChunk.countDocuments();
    const newest = await KnowledgeChunk.findOne()
      .sort({ updatedAt: -1 })
      .select('updatedAt');
    res.json({
      success: true,
      data: { chunks: count, lastIndexedAt: newest?.updatedAt || null },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
