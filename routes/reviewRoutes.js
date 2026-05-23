const express = require('express');
const router = express.Router();
const {
  getReviews,
  createReview,
  updateReview,
  deleteReview,
} = require('../controllers/reviewController');
const { protect, adminOnly, optionalAuth } = require('../middleware/auth');

// GET works in two modes — public (only approved) and admin (?all=true sees pending too).
// optionalAuth attaches req.user if a valid token is present, so admins viewing the
// admin Reviews page can pass ?all=true and get pending reviews back.
router
  .route('/')
  .get(optionalAuth, getReviews)
  .post(optionalAuth, createReview);

router
  .route('/:id')
  .put(protect, adminOnly, updateReview)
  .delete(protect, adminOnly, deleteReview);

module.exports = router;
