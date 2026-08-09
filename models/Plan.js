const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      maxlength: 100,
    },
    price: {
      type: String,
      required: [true, 'Price is required'],
      trim: true,
    },
    period: {
      type: String,
      default: 'per month',
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    features: [
      {
        type: String,
      },
    ],
    isPopular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    ctaText: {
      type: String,
      default: 'Get Started',
      trim: true,
    },
    ctaLink: {
      type: String,
      default: '/contact',
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Plan', planSchema);
