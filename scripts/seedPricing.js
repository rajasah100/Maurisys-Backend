require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const PricingRule = require('../models/PricingRule');

/**
 * Seeds a generic starter rate card.
 *
 * ⚠️  THESE ARE PLACEHOLDER FIGURES, NOT MAURISYS' REAL RATES.
 *
 * They are broadly plausible for the Nepali IT market and exist so the whole
 * quotation path is testable end to end. They have NOT been validated against
 * actual Maurisys pricing. Review and replace every row from the admin Pricing
 * page before the chatbot is exposed to real visitors — each row carries
 * `notes: 'PLACEHOLDER'` so unreviewed rows are easy to spot.
 *
 *   node scripts/seedPricing.js
 *
 * Re-running upserts by category, so edits made in the admin to a row you have
 * already reviewed will be overwritten — seed once, then edit in the admin.
 */

const PLACEHOLDER = 'PLACEHOLDER — review and replace with real Maurisys rates';

const commonModifiers = [
  { key: 'rush', label: 'Rush delivery', type: 'multiplier', value: 1.3 },
  { key: 'multilingual', label: 'Multi-language support', type: 'multiplier', value: 1.25 },
];

const rules = [
  {
    category: 'website-brochure',
    label: 'Business / brochure website (up to 5 pages)',
    unit: 'fixed',
    minPrice: 25000,
    maxPrice: 60000,
    typicalTimeline: '2–4 weeks',
    order: 1,
    modifiers: [
      ...commonModifiers,
      { key: 'cms', label: 'CMS / admin panel', type: 'addition', value: 20000 },
    ],
  },
  {
    category: 'website-business',
    label: 'Larger business website (up to 10–15 pages)',
    unit: 'fixed',
    minPrice: 60000,
    maxPrice: 120000,
    typicalTimeline: '3–6 weeks',
    order: 2,
    modifiers: [
      ...commonModifiers,
      { key: 'cms', label: 'CMS / admin panel', type: 'addition', value: 25000 },
    ],
  },
  {
    category: 'website-ecommerce',
    label: 'E-commerce website',
    unit: 'fixed',
    minPrice: 100000,
    maxPrice: 250000,
    typicalTimeline: '6–10 weeks',
    order: 3,
    modifiers: [
      ...commonModifiers,
      { key: 'payment-gateway', label: 'Payment gateway integration', type: 'addition', value: 30000 },
    ],
  },
  {
    category: 'app-single-platform',
    label: 'Mobile app — single platform (Android or iOS)',
    unit: 'fixed',
    minPrice: 150000,
    maxPrice: 350000,
    typicalTimeline: '8–12 weeks',
    order: 4,
    modifiers: [
      ...commonModifiers,
      { key: 'backend', label: 'Custom backend / API', type: 'addition', value: 60000 },
    ],
  },
  {
    category: 'app-cross-platform',
    label: 'Mobile app — cross-platform (Android + iOS)',
    unit: 'fixed',
    minPrice: 200000,
    maxPrice: 450000,
    typicalTimeline: '10–16 weeks',
    order: 5,
    modifiers: [
      ...commonModifiers,
      { key: 'backend', label: 'Custom backend / API', type: 'addition', value: 60000 },
    ],
  },
  {
    category: 'custom-software',
    label: 'Custom software / web application',
    unit: 'fixed',
    minPrice: 200000,
    maxPrice: 600000,
    typicalTimeline: '8–20 weeks',
    order: 6,
    modifiers: commonModifiers,
  },
  {
    category: 'uiux-design',
    label: 'UI/UX design',
    unit: 'per-screen',
    minPrice: 3000,
    maxPrice: 6000,
    typicalTimeline: '1–3 weeks',
    order: 7,
    modifiers: [],
  },
  {
    category: 'graphic-design',
    label: 'Graphic design',
    unit: 'per-item',
    minPrice: 1500,
    maxPrice: 4000,
    typicalTimeline: '2–5 days',
    order: 8,
    modifiers: [],
  },
  {
    category: 'seo',
    label: 'SEO optimization',
    unit: 'per-month',
    minPrice: 15000,
    maxPrice: 40000,
    typicalTimeline: 'ongoing, results in 3–6 months',
    order: 9,
    modifiers: [],
  },
  {
    category: 'digital-marketing',
    label: 'Digital marketing / social media management',
    unit: 'per-month',
    minPrice: 20000,
    maxPrice: 50000,
    typicalTimeline: 'ongoing, monthly',
    order: 10,
    modifiers: [],
  },
  {
    category: 'content-writing',
    label: 'Content writing',
    unit: 'per-item',
    minPrice: 1500,
    maxPrice: 4000,
    typicalTimeline: '2–5 days per article',
    order: 11,
    modifiers: [],
  },
  {
    category: 'backlinks',
    label: 'Quality backlinks',
    unit: 'per-item',
    minPrice: 500,
    maxPrice: 2000,
    typicalTimeline: '1–2 weeks',
    order: 12,
    modifiers: [],
  },
  {
    category: 'hosting',
    label: 'Domain & hosting',
    unit: 'per-year',
    minPrice: 5000,
    maxPrice: 15000,
    typicalTimeline: 'set up within 1–2 days',
    order: 13,
    modifiers: [],
  },
  {
    category: 'ai-automation',
    label: 'AI & automation',
    unit: 'fixed',
    minPrice: 100000,
    maxPrice: 400000,
    typicalTimeline: '4–12 weeks',
    order: 14,
    modifiers: commonModifiers,
  },
  {
    category: 'hourly',
    label: 'Hourly consulting / development',
    unit: 'per-hour',
    minPrice: 1500,
    maxPrice: 3000,
    typicalTimeline: 'as needed',
    order: 15,
    modifiers: [],
  },
  {
    // Deliberately unpriced — a wrong number here is expensive.
    category: 'enterprise',
    label: 'Enterprise / government projects',
    unit: 'fixed',
    minPrice: 0,
    maxPrice: 0,
    typicalTimeline: '',
    requiresConsultation: true,
    order: 16,
    modifiers: [],
  },
];

const run = async () => {
  await connectDB();

  for (const rule of rules) {
    await PricingRule.findOneAndUpdate(
      { category: rule.category },
      { ...rule, currency: 'NPR', isActive: true, notes: PLACEHOLDER },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const count = await PricingRule.countDocuments();
  console.log(`Seeded ${rules.length} pricing rules (${count} total).`);
  console.log('\n⚠️  All rows are PLACEHOLDERS. Review them in the admin');
  console.log('   Pricing page and replace with real Maurisys rates before');
  console.log('   letting the chatbot quote to real visitors.');

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
