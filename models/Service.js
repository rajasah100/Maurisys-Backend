const mongoose = require('mongoose');
const slugify = require('slugify');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Service title is required'],
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    shortDescription: {
      type: String,
      required: true,
      maxlength: 250,
    },
    description: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      default: 'code',
    },
    image: {
      type: String,
      default: '',
    },
    features: [
      {
        type: String,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

serviceSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = slugify(this.title, { lower: true, strict: true });
  }
  next();
});

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(serviceSchema, 'service');

module.exports = mongoose.model('Service', serviceSchema);
