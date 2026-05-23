const express = require('express');
const router = express.Router();
const {
  submitContact,
  getContacts,
  updateContactStatus,
} = require('../controllers/contactController');
const { protect, adminOnly } = require('../middleware/auth');

router.route('/').post(submitContact).get(protect, adminOnly, getContacts);
router.route('/:id').put(protect, adminOnly, updateContactStatus);

module.exports = router;
