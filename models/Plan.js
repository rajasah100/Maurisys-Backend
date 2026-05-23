const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      maxlength: 60,
    },
    price: {
      type: String,
      required: [true, 'Plan price is required'],
      trim: true,
    },
    period: {
      type: String,
      default: 'per month',
      trim: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 250,
    },
    features: [
      {
        type: String,
        trim: true,
      },
    ],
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
    isPopular: {
      type: Boolean,
      default: false,
    },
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

module.exports = mongoose.model('Plan', planSchema);
