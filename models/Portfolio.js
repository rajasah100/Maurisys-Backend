const mongoose = require('mongoose');
const slugify = require('slugify');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const portfolioSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    category: {
      type: String,
      required: true,
      enum: ['web', 'mobile', 'graphics', 'seo', 'branding', 'other'],
      default: 'web',
    },
    description: {
      type: String,
      required: true,
    },
    image: {
      type: String,
      required: true,
    },
    technologies: [
      {
        type: String,
      },
    ],
    projectUrl: {
      type: String,
      default: '',
    },
    client: {
      type: String,
      default: '',
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

portfolioSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = slugify(this.title, { lower: true, strict: true });
  }
  next();
});

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(portfolioSchema, 'portfolio');

module.exports = mongoose.model('Portfolio', portfolioSchema);
