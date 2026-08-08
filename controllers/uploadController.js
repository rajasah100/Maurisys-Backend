const cloudinary = require('../config/cloudinary');

const streamUpload = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (result) resolve(result);
        else reject(error);
      }
    );
    stream.end(buffer);
  });

// @desc    Upload a single image to Cloudinary
// @route   POST /api/upload
// @access  Admin only
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided' });
    }

    const folder = req.body.folder ? `maurisys/${req.body.folder}` : 'maurisys/uploads';
    const result = await streamUpload(req.file.buffer, folder);

    res.status(201).json({
      success: true,
      data: {
        url: result.secure_url,
        publicId: result.public_id,
      },
    });
  } catch (error) {
  console.error("Upload Error:", error);

  res.status(500).json({
    success: false,
    message: error.message,
    stack: error.stack,
  });
}
};

// @desc    Delete an image from Cloudinary
// @route   DELETE /api/upload/:publicId
// @access  Admin only
exports.deleteImage = async (req, res) => {
  try {
    // publicId may contain slashes (folder/name), so it's passed as a query param
    const { publicId } = req.query;
    if (!publicId) {
      return res.status(400).json({ success: false, message: 'publicId is required' });
    }
    await cloudinary.uploader.destroy(publicId);
    res.json({ success: true, message: 'Image deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Image delete failed' });
  }
};
