const multer = require('multer');

// Store the file in memory as a buffer; we stream it straight to Cloudinary
// from the controller instead of writing it to disk first (important for
// serverless/Vercel where the filesystem is read-only/ephemeral).
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

module.exports = upload;
