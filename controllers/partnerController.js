const Partner = require('../models/Partner');

// @desc    Get all partners (public sees active only; admin can pass ?active=all)
// @route   GET /api/partners
exports.getPartners = async (req, res) => {
  try {
    const { active } = req.query;
    const filter = {};
    if (active === 'false') {
      filter.isActive = false;
    } else if (active !== 'all') {
      filter.isActive = true;
    }

    const partners = await Partner.find(filter).sort({ order: 1, createdAt: 1 });
    res.json({ success: true, count: partners.length, data: partners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single partner
// @route   GET /api/partners/:id
exports.getPartner = async (req, res) => {
  try {
    const partner = await Partner.findById(req.params.id);
    if (!partner)
      return res.status(404).json({ success: false, message: 'Partner not found' });
    res.json({ success: true, data: partner });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create partner (admin)
// @route   POST /api/partners
exports.createPartner = async (req, res) => {
  try {
    const partner = await Partner.create(req.body);
    res.status(201).json({ success: true, data: partner });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Update partner (admin)
// @route   PUT /api/partners/:id
exports.updatePartner = async (req, res) => {
  try {
    const partner = await Partner.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!partner)
      return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: partner });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Delete partner (admin)
// @route   DELETE /api/partners/:id
exports.deletePartner = async (req, res) => {
  try {
    const partner = await Partner.findByIdAndDelete(req.params.id);
    if (!partner)
      return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Partner deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
