const Team = require("../models/Team");

// @desc    Get all team members (optionally filtered by category)
// @route   GET /api/team
exports.getTeam = async (req, res) => {
  try {
    const { category, active } = req.query;
    const filter = {};
    if (category && category !== "all") filter.category = category;
    if (active === "false") {
      filter.isActive = false;
    } else if (active !== "all") {
      filter.isActive = true;
    }

    const members = await Team.find(filter).sort({
      category: 1,
      order: 1,
      createdAt: 1,
    });
    res.json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single team member
// @route   GET /api/team/:id
exports.getTeamMember = async (req, res) => {
  try {
    const member = await Team.findById(req.params.id);
    if (!member)
      return res
        .status(404)
        .json({ success: false, message: "Team member not found" });
    res.json({ success: true, data: member });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create team member (admin)
// @route   POST /api/team
exports.createTeamMember = async (req, res) => {
  try {
    const member = await Team.create(req.body);
    res.status(201).json({ success: true, data: member });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Update team member (admin)
// @route   PUT /api/team/:id
exports.updateTeamMember = async (req, res) => {
  try {
    const member = await Team.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!member)
      return res.status(404).json({ success: false, message: "Not found" });
    res.json({ success: true, data: member });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc    Delete team member (admin)
// @route   DELETE /api/team/:id
exports.deleteTeamMember = async (req, res) => {
  try {
    const member = await Team.findByIdAndDelete(req.params.id);
    if (!member)
      return res.status(404).json({ success: false, message: "Not found" });
    res.json({ success: true, message: "Team member deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
