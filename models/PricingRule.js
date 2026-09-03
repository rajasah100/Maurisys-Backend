const mongoose = require('mongoose');

/**
 * The rate card the quotation engine computes from.
 *
 * Deliberately NOT part of the chatbot's vector corpus: the model reaches these
 * numbers only through computeQuote(), which does the arithmetic in code. If
 * the rate card were retrievable the model could freehand its own estimates
 * from it, which is exactly the failure this design exists to prevent.
 *
 * Every row is editable from the admin, so prices change without a redeploy.
 */
const modifierSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },      // 'ecommerce'
    label: { type: String, required: true },     // 'E-commerce functionality'
    type: { type: String, enum: ['multiplier', 'addition'], required: true },
    value: { type: Number, required: true },     // 1.4  |  25000
  },
  { _id: false }
);

const pricingRuleSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    label: { type: String, required: true, trim: true },
    // How minPrice/maxPrice should be read.
    unit: {
      type: String,
      required: true,
      enum: ['fixed', 'per-page', 'per-screen', 'per-item', 'per-month', 'per-year', 'per-hour'],
      default: 'fixed',
    },
    minPrice: { type: Number, required: true, min: 0 },
    maxPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'NPR' },
    typicalTimeline: { type: String, default: '' },
    modifiers: [modifierSchema],
    notes: { type: String, default: '' },
    // Routes to a consultation instead of returning a number — for work where a
    // wrong figure is expensive (enterprise, government, unusual integrations).
    requiresConsultation: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PricingRule', pricingRuleSchema);
