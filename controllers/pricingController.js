const PricingRule = require('../models/PricingRule');

// @desc    List pricing rules (admin)
// @route   GET /api/pricing
exports.getPricingRules = async (req, res) => {
  try {
    const rules = await PricingRule.find().sort({ order: 1, createdAt: 1 });
    res.json({ success: true, count: rules.length, data: rules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create pricing rule (admin)
// @route   POST /api/pricing
exports.createPricingRule = async (req, res) => {
  try {
    const rule = await PricingRule.create(req.body);
    res.status(201).json({ success: true, data: rule });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Update pricing rule (admin)
// @route   PUT /api/pricing/:id
exports.updatePricingRule = async (req, res) => {
  try {
    const rule = await PricingRule.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!rule) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: rule });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Delete pricing rule (admin)
// @route   DELETE /api/pricing/:id
exports.deletePricingRule = async (req, res) => {
  try {
    const rule = await PricingRule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Pricing rule deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
