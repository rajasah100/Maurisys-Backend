const mongoose = require('mongoose');
const slugify = require('slugify');
const { attachAutoReindex } = require('../services/rag/autoReindex');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: 150,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    category: {
      type: String,
      required: true,
      enum: ['software', 'hardware', 'subscription', 'service-bundle', 'other'],
      default: 'software',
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
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: 0,
    },
    discountPrice: {
      type: Number,
      default: null,
      min: 0,
    },
    image: {
      type: String,
      required: [true, 'Product image is required'],
    },
    gallery: [
      {
        type: String,
      },
    ],
    features: [
      {
        type: String,
      },
    ],
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
    sku: {
      type: String,
      default: '',
      trim: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productSchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = slugify(this.name, { lower: true, strict: true });
  }
  next();
});

// Keep the chatbot's knowledge index in step with edits to this content.
attachAutoReindex(productSchema, 'product');

module.exports = mongoose.model('Product', productSchema);
