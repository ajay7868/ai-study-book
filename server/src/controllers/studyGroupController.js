const crypto = require('crypto');
const StudyGroup = require('../models/StudyGroup');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Create a study group
const createGroup = asyncHandler(async (req, res) => {
  const { name, description, isPublic, maxMembers } = req.body;

  if (!name) throw new ApiError(400, 'Group name is required');

  const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();

  const group = await StudyGroup.create({
    name,
    description,
    creator: req.user.id,
    isPublic: isPublic === true,
    maxMembers: maxMembers || 50,
    inviteCode,
    members: [{ user: req.user.id, role: 'admin' }],
  });

  res.status(201).json(new ApiResponse(201, { group }, 'Study group created'));
});

// @desc    Get public study groups
const getPublicGroups = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12, search } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));

  const filter = { isPublic: true };
  if (search) filter.name = { $regex: search, $options: 'i' };

  const [groups, total] = await Promise.all([
    StudyGroup.find(filter)
      .populate('creator', 'name')
      .populate('currentlyReading', 'title author coverImage')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    StudyGroup.countDocuments(filter),
  ]);

  const result = groups.map((g) => ({
    ...g.toObject(),
    memberCount: g.members.length,
    members: undefined,
  }));

  res.status(200).json(new ApiResponse(200, {
    groups: result,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  }));
});

// @desc    Get my groups
const getMyGroups = asyncHandler(async (req, res) => {
  const groups = await StudyGroup.find({ 'members.user': req.user.id })
    .populate('creator', 'name')
    .populate('currentlyReading', 'title author coverImage')
    .sort({ updatedAt: -1 });

  const result = groups.map((g) => ({
    ...g.toObject(),
    memberCount: g.members.length,
  }));

  res.status(200).json(new ApiResponse(200, { groups: result }));
});

// @desc    Get group details
const getGroup = asyncHandler(async (req, res) => {
  const group = await StudyGroup.findById(req.params.id)
    .populate('creator', 'name')
    .populate('members.user', 'name')
    .populate('currentlyReading', 'title author coverImage');

  if (!group) throw new ApiError(404, 'Group not found');

  const isMember = !!req.user && group.members.some((m) => m.user?._id?.toString() === req.user.id.toString());
  if (!group.isPublic && !isMember) {
    throw new ApiError(403, 'This group is private');
  }

  const groupObj = group.toObject();
  groupObj.memberCount = group.members.length;

  // Keep private/member details hidden from non-members.
  if (!isMember) {
    groupObj.members = undefined;
    groupObj.inviteCode = undefined;
  }

  res.status(200).json(new ApiResponse(200, { group: groupObj }));
});

// @desc    Join a group (by ID or invite code)
const joinGroup = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body || {};

  let group;
  if (req.params.id) {
    group = await StudyGroup.findById(req.params.id);
  } else if (inviteCode) {
    const normalizedCode = String(inviteCode).trim().toUpperCase();
    group = await StudyGroup.findOne({ inviteCode: normalizedCode });
    if (!group) {
      group = await StudyGroup.findOne({
        inviteCode: { $regex: `^${normalizedCode}$`, $options: 'i' },
      });
    }
  }

  if (!group) throw new ApiError(404, 'Group not found');

  if (req.params.id && group.isPublic === false) {
    throw new ApiError(403, 'This group is private. Join with invite code.');
  }

  const isMember = group.members.some((m) => m.user.toString() === req.user.id);
  if (isMember) throw new ApiError(400, 'Already a member');

  if (group.members.length >= group.maxMembers) {
    throw new ApiError(400, 'Group is full');
  }

  group.members.push({ user: req.user.id, role: 'member' });
  await group.save();

  res.status(200).json(new ApiResponse(200, { memberCount: group.members.length }, 'Joined group'));
});

// @desc    Leave a group
const leaveGroup = asyncHandler(async (req, res) => {
  const group = await StudyGroup.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');

  group.members = group.members.filter((m) => m.user.toString() !== req.user.id);
  await group.save();

  res.status(200).json(new ApiResponse(200, null, 'Left group'));
});

// @desc    Set currently reading book for group
const setCurrentlyReading = asyncHandler(async (req, res) => {
  const { bookId } = req.body;
  const group = await StudyGroup.findById(req.params.id);
  if (!group) throw new ApiError(404, 'Group not found');

  const isAdmin = group.members.some(
    (m) => m.user.toString() === req.user.id && m.role === 'admin'
  );
  if (!isAdmin && group.creator.toString() !== req.user.id) {
    throw new ApiError(403, 'Only group admin can set the reading book');
  }

  group.currentlyReading = bookId || null;
  await group.save();

  res.status(200).json(new ApiResponse(200, { group }, 'Currently reading updated'));
});

module.exports = { createGroup, getPublicGroups, getMyGroups, getGroup, joinGroup, leaveGroup, setCurrentlyReading };
