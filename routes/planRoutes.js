const express = require('express');
const router = express.Router();
const {
  getPlans,
  getPlanById,
  createPlan,
  updatePlan,
  deletePlan,
} = require('../controllers/planController');
const { protect, adminOnly } = require('../middleware/auth');

router
  .route('/')
  .get(getPlans)
  .post(protect, adminOnly, createPlan);

router
  .route('/:id')
  .get(getPlanById)
  .put(protect, adminOnly, updatePlan)
  .delete(protect, adminOnly, deletePlan);

module.exports = router;
