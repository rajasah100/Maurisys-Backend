const mongoose = require('mongoose');
const slugify = require('slugify');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Blog title is required'],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    excerpt: {
      type: String,
      required: true,
      maxlength: 300,
    },
    content: {
      type: String,
      required: true,
    },
    coverImage: {
      type: String,
      default: '',
    },
    author: {
      type: String,
      default: 'Admin',
    },
    category: {
      type: String,
      default: 'General',
    },
    tags: [String],
    views: {
      type: Number,
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

blogSchema.pre('save', function (next) {
  if (this.isModified('title')) {
    this.slug = slugify(this.title, { lower: true, strict: true });
  }
  next();
});

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(blogSchema, 'blog');

module.exports = mongoose.model('Blog', blogSchema);
