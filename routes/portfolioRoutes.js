const express = require('express');
const router = express.Router();
const {
  getPortfolio,
  getPortfolioBySlug,
  createPortfolio,
  updatePortfolio,
  deletePortfolio,
} = require('../controllers/portfolioController');
const { protect, adminOnly } = require('../middleware/auth');

router.route('/').get(getPortfolio).post(protect, adminOnly, createPortfolio);
router.route('/:slug').get(getPortfolioBySlug);
router
  .route('/:id')
  .put(protect, adminOnly, updatePortfolio)
  .delete(protect, adminOnly, deletePortfolio);

module.exports = router;
