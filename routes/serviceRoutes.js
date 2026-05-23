const express = require('express');
const router = express.Router();
const {
  getServices,
  getServiceBySlug,
  createService,
  updateService,
  deleteService,
} = require('../controllers/serviceController');
const { protect, adminOnly } = require('../middleware/auth');

router.route('/').get(getServices).post(protect, adminOnly, createService);
router.route('/:slug').get(getServiceBySlug);
router
  .route('/:id')
  .put(protect, adminOnly, updateService)
  .delete(protect, adminOnly, deleteService);

module.exports = router;
