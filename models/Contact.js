const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    phone: {
      type: String,
      trim: true,
    },
    subject: {
      type: String,
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
    },
    status: {
      type: String,
      enum: ['new', 'read', 'replied', 'archived'],
      default: 'new',
    },
    // Where the lead came from. Chatbot leads arrive with the requirements the
    // visitor described, which is far richer than a blank contact form.
    source: {
      type: String,
      enum: ['website', 'chatbot'],
      default: 'website',
    },
    // Exactly what the assistant quoted, stored verbatim so the team can see
    // what the visitor was told before they follow up — and so a disputed
    // number can always be traced back.
    quoteSnapshot: {
      type: {
        category: String,
        label: String,
        quantity: Number,
        minTotal: Number,
        maxTotal: Number,
        formatted: String,
        timeline: String,
        appliedModifiers: [String],
        quotedAt: Date,
      },
      default: undefined,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Contact', contactSchema);
