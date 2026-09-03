const mongoose = require('mongoose');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const partnerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Partner name is required'],
      trim: true,
      maxlength: 120,
    },
    logo: {
      type: String,
      required: [true, 'Partner logo is required'],
    },
    website: {
      type: String,
      default: '',
      trim: true,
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
attachAutoReindex(partnerSchema, 'partner');

module.exports = mongoose.model('Partner', partnerSchema);
