const mongoose = require('mongoose');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      required: [true, 'Role/title is required'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      required: true,
      enum: ['leadership', 'development', 'design', 'marketing', 'sales', 'support', 'other'],
      default: 'other',
    },
    bio: {
      type: String,
      default: '',
      maxlength: 600,
    },
    image: {
      type: String,
      required: [true, 'Photo is required'],
    },
    socials: {
      linkedin: { type: String, default: '' },
      twitter: { type: String, default: '' },
      github: { type: String, default: '' },
      email: { type: String, default: '' },
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(teamSchema, 'team');

module.exports = mongoose.model('Team', teamSchema);
