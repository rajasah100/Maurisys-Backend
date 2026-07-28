const express = require('express');
const router = express.Router();
const { uploadImage, deleteImage } = require('../controllers/uploadController');
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', protect, adminOnly, upload.single('image'), uploadImage);
router.delete('/', protect, adminOnly, deleteImage);

module.exports = router;
