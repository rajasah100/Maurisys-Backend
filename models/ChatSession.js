const mongoose = require('mongoose');

/**
 * Server-side conversation history for the site assistant.
 *
 * History is stored here rather than sent up by the client on each turn: a
 * client-supplied transcript could contain fabricated assistant messages,
 * which is a straightforward way to steer the bot into saying things it
 * otherwise wouldn't.
 *
 * Sessions expire on their own — this is anonymous visitor chatter, and
 * keeping it indefinitely is a liability with no benefit.
 */
const chatSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    messages: [
      {
        _id: false,
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
      },
    ],
    lastActiveAt: { type: Date, default: Date.now },
    // The most recent estimate given in this conversation, so that when the
    // visitor later supplies their details the lead can be attached to the
    // number they were actually shown.
    lastQuote: { type: mongoose.Schema.Types.Mixed, default: null },
    leadCaptured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Drop sessions 30 days after their last message.
chatSessionSchema.index({ lastActiveAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model('ChatSession', chatSessionSchema);
