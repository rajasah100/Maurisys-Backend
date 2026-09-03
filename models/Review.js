const mongoose = require('mongoose');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const reviewSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
    },
    role: {
      // free-form description: e.g. "Founder, BrightStart", "Verified Customer", "Project Manager"
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    text: {
      type: String,
      required: [true, 'Review text is required'],
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },
    image: {
      type: String,
      default: '',
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ isApproved: 1, createdAt: -1 });

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(reviewSchema, 'review');

module.exports = mongoose.model('Review', reviewSchema);
