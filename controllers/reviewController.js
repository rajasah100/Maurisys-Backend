const Review = require('../models/Review');

// @desc    Get reviews (public: only approved, admin can pass ?all=true)
// @route   GET /api/reviews
exports.getReviews = async (req, res) => {
  try {
    const { all, status, featured, limit } = req.query;

    // Only admins (verified by middleware on dedicated admin route, see below) get to use ?all=true.
    // For the public route, we always filter to approved.
    const filter = {};
    if (all === 'true' && req.user && req.user.role === 'admin') {
      // admin sees everything; filter by status if provided
      if (status === 'pending') filter.isApproved = false;
      if (status === 'approved') filter.isApproved = true;
    } else {
      filter.isApproved = true;
    }

    if (featured === 'true') filter.isFeatured = true;

    const lim = Math.min(parseInt(limit, 10) || 0, 100);
    const query = Review.find(filter).sort({ createdAt: -1 });
    if (lim > 0) query.limit(lim);

    const reviews = await query.exec();
    res.json({ success: true, count: reviews.length, data: reviews });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Submit a review (public, but auto-fills from user if signed in)
// @route   POST /api/reviews
exports.createReview = async (req, res) => {
  try {
    const { name, email, role, rating, text, image } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res
        .status(400)
        .json({ success: false, message: 'Rating must be between 1 and 5' });
    }
    if (!text || text.trim().length < 10) {
      return res
        .status(400)
        .json({ success: false, message: 'Review must be at least 10 characters' });
    }

    // If user is logged in, prefer their account info
    let payload;
    if (req.user) {
      payload = {
        name: req.user.name,
        email: req.user.email,
        role: role || '',
        rating,
        text,
        image: req.user.avatar || image || '',
        user: req.user._id,
        // logged-in users still need approval to keep moderation simple
        isApproved: false,
      };
    } else {
      if (!name || !email) {
        return res
          .status(400)
          .json({ success: false, message: 'Name and email are required' });
      }
      payload = {
        name,
        email,
        role: role || '',
        rating,
        text,
        image: image || '',
        user: null,
        isApproved: false,
      };
    }

    const review = await Review.create(payload);
    res.status(201).json({
      success: true,
      message: 'Thank you! Your review will appear once approved.',
      data: review,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Update a review (admin only - approve, edit, feature)
// @route   PUT /api/reviews/:id
exports.updateReview = async (req, res) => {
  try {
    const allowed = ['name', 'role', 'rating', 'text', 'image', 'isApproved', 'isFeatured'];
    const update = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) update[k] = req.body[k];
    }

    const review = await Review.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, data: review });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Delete a review (admin)
// @route   DELETE /api/reviews/:id
exports.deleteReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    res.json({ success: true, message: 'Review deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
