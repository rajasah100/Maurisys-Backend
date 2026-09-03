const express = require('express');
const router = express.Router();
const {
  getPricingRules,
  createPricingRule,
  updatePricingRule,
  deletePricingRule,
} = require('../controllers/pricingController');
const { protect, adminOnly } = require('../middleware/auth');

// Admin-only throughout. The rate card is not public: visitors reach these
// numbers only through the chatbot's quote flow, which computes from them.
router
  .route('/')
  .get(protect, adminOnly, getPricingRules)
  .post(protect, adminOnly, createPricingRule);
router
  .route('/:id')
  .put(protect, adminOnly, updatePricingRule)
  .delete(protect, adminOnly, deletePricingRule);

module.exports = router;
