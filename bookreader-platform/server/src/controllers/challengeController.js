const ReadingChallenge = require('../models/ReadingChallenge');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get user's challenges
// @route   GET /api/challenges
const getChallenges = asyncHandler(async (req, res) => {
  const { status } = req.query; // active, completed, all

  const filter = { user: req.user.id };
  if (status === 'active') {
    filter.isActive = true;
    filter.isCompleted = false;
  } else if (status === 'completed') {
    filter.isCompleted = true;
  }

  const challenges = await ReadingChallenge.find(filter)
    .populate('booksCompleted', 'title author coverImage')
    .sort({ createdAt: -1 })
    .limit(20);

  res.status(200).json(new ApiResponse(200, { challenges }));
});

// @desc    Create a new challenge
// @route   POST /api/challenges
const createChallenge = asyncHandler(async (req, res) => {
  const { title, type, target, startDate, endDate } = req.body;

  if (!title || !type || !target || !startDate || !endDate) {
    throw new ApiError(400, 'All fields are required');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (end <= start) {
    throw new ApiError(400, 'End date must be after start date');
  }

  // Limit active challenges to 5
  const activeCount = await ReadingChallenge.countDocuments({
    user: req.user.id,
    isActive: true,
    isCompleted: false,
  });
  if (activeCount >= 5) {
    throw new ApiError(400, 'Maximum 5 active challenges allowed');
  }

  const challenge = await ReadingChallenge.create({
    user: req.user.id,
    title,
    type,
    target,
    startDate: start,
    endDate: end,
  });

  res.status(201).json(new ApiResponse(201, { challenge }, 'Challenge created'));
});

// @desc    Update challenge (manual progress or edit)
// @route   PUT /api/challenges/:id
const updateChallenge = asyncHandler(async (req, res) => {
  const challenge = await ReadingChallenge.findOne({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!challenge) throw new ApiError(404, 'Challenge not found');

  const { current, isActive } = req.body;
  if (current !== undefined) {
    const val = Math.max(0, parseInt(current) || 0);
    challenge.current = val;
    if (val >= challenge.target && !challenge.isCompleted) {
      challenge.isCompleted = true;
      challenge.completedAt = new Date();
    }
  }
  if (isActive !== undefined) {
    challenge.isActive = isActive;
  }

  await challenge.save();

  res.status(200).json(new ApiResponse(200, { challenge }, 'Challenge updated'));
});

// @desc    Delete a challenge
// @route   DELETE /api/challenges/:id
const deleteChallenge = asyncHandler(async (req, res) => {
  const challenge = await ReadingChallenge.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!challenge) throw new ApiError(404, 'Challenge not found');

  res.status(200).json(new ApiResponse(200, null, 'Challenge deleted'));
});

module.exports = { getChallenges, createChallenge, updateChallenge, deleteChallenge };
