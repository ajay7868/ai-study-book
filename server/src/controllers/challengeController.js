const ReadingChallenge = require('../models/ReadingChallenge');
const GroupChallenge = require('../models/GroupChallenge');
const StudyGroup = require('../models/StudyGroup');
const ReadingProgress = require('../models/ReadingProgress');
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

// @desc    List active group challenges for user's groups
// @route   GET /api/challenges/groups/mine
const getMyGroupChallenges = asyncHandler(async (req, res) => {
  const groups = await StudyGroup.find({ 'members.user': req.user.id }).select('_id name');
  const groupIds = groups.map((g) => g._id);
  const challenges = await GroupChallenge.find({ group: { $in: groupIds }, isActive: true })
    .populate('group', 'name currentlyReading')
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 })
    .limit(20);
  res.status(200).json(new ApiResponse(200, { challenges }));
});

// @desc    Create a group pages-read challenge
// @route   POST /api/challenges/groups/:groupId
const createGroupChallenge = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { title, target, endDate } = req.body;
  if (!title || !target || !endDate) {
    throw new ApiError(400, 'Title, target and endDate are required');
  }

  const group = await StudyGroup.findById(groupId);
  if (!group) throw new ApiError(404, 'Study group not found');

  const member = group.members.find((m) => m.user.toString() === req.user.id.toString());
  if (!member) throw new ApiError(403, 'Only group members can create group challenges');
  if (member.role !== 'admin' && group.creator.toString() !== req.user.id.toString()) {
    throw new ApiError(403, 'Only group admins can create group challenges');
  }

  const challenge = await GroupChallenge.create({
    group: group._id,
    createdBy: req.user.id,
    title,
    target: parseInt(target, 10),
    startDate: new Date(),
    endDate: new Date(endDate),
    metric: 'pages_read',
  });

  res.status(201).json(new ApiResponse(201, { challenge }, 'Group challenge created'));
});

// @desc    Get scoreboard for a group challenge
// @route   GET /api/challenges/groups/:groupId/:challengeId/scoreboard
const getGroupChallengeScoreboard = asyncHandler(async (req, res) => {
  const { groupId, challengeId } = req.params;
  const challenge = await GroupChallenge.findOne({ _id: challengeId, group: groupId }).populate('group');
  if (!challenge) throw new ApiError(404, 'Group challenge not found');

  const group = await StudyGroup.findById(groupId).populate('members.user', 'name');
  if (!group) throw new ApiError(404, 'Study group not found');
  const isMember = group.members.some((m) => m.user?._id?.toString() === req.user.id.toString());
  if (!isMember) throw new ApiError(403, 'Only group members can view this challenge');

  const currentBook = group.currentlyReading;
  if (!currentBook) {
    return res.status(200).json(new ApiResponse(200, {
      challenge,
      metric: { current: 0, target: challenge.target, progress: 0 },
      members: [],
      note: 'Set a currently reading book in the group to start the challenge.',
    }));
  }

  const memberIds = group.members.map((m) => m.user._id);
  const progressRows = await ReadingProgress.find({
    user: { $in: memberIds },
    book: currentBook,
  }).select('user lastPageRead');

  const pagesByUser = new Map(progressRows.map((row) => [row.user.toString(), row.lastPageRead || 0]));
  const members = group.members
    .map((m) => ({
      userId: m.user._id,
      name: m.user.name || 'Student',
      role: m.role,
      pagesRead: pagesByUser.get(m.user._id.toString()) || 0,
    }))
    .sort((a, b) => b.pagesRead - a.pagesRead);

  const current = members.reduce((sum, m) => sum + m.pagesRead, 0);
  const percent = Math.min(100, Math.round((current / challenge.target) * 100));

  if (current >= challenge.target && challenge.isActive) {
    challenge.isActive = false;
    await challenge.save();
  }

  res.status(200).json(new ApiResponse(200, {
    challenge,
    metric: { current, target: challenge.target, progress: percent },
    members,
  }));
});

module.exports = {
  getChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
  getMyGroupChallenges,
  createGroupChallenge,
  getGroupChallengeScoreboard,
};
