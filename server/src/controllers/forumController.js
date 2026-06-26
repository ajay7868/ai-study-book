const ChapterForum = require('../models/ChapterForum');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { findBookBySlugOrId } = require('../utils/findBook');
const { assertCanAccessBookPage } = require('../utils/bookAccess');

/**
 * @desc    Create a new discussion thread for a chapter
 * @route   POST /api/forum/threads
 * @access  Private
 */
const createThread = asyncHandler(async (req, res) => {
  const { bookId, chapter, title, content, tags } = req.body;

  // Validation
  if (!bookId || !chapter || !title || !content) {
    throw new ApiError(400, 'Book ID, chapter, title, and content are required');
  }

  if (chapter < 1) {
    throw new ApiError(400, 'Chapter must be a positive number');
  }

  // Verify book exists and is published
  const book = await findBookBySlugOrId(bookId);
  if (!book || !book.isPublished) {
    throw new ApiError(404, 'Book not found');
  }

  // Verify user has access to this chapter
  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber: 1,
    errorMessage: 'Purchase or subscription required to discuss this book',
  });

  // Create thread
  const thread = await ChapterForum.create({
    book: book._id,
    chapter,
    title,
    content,
    author: req.user.id,
    tags: tags || [],
  });

  const populated = await thread.populate([
    { path: 'author', select: 'name phone' },
    { path: 'book', select: 'title slug' },
  ]);

  res.status(201).json(
    new ApiResponse(201, { thread: populated }, 'Discussion thread created')
  );
});

/**
 * @desc    Reply to a discussion thread
 * @route   POST /api/forum/threads/:threadId/reply
 * @access  Private
 */
const replyToThread = asyncHandler(async (req, res) => {
  const { threadId } = req.params;
  const { content } = req.body;

  if (!content) {
    throw new ApiError(400, 'Reply content is required');
  }

  // Find parent thread
  const parentThread = await ChapterForum.findOne({
    _id: threadId,
    parentThread: null, // Only reply to top-level threads
    status: 'active',
  });

  if (!parentThread) {
    throw new ApiError(404, 'Thread not found or is closed');
  }

  // Verify user has access to this book/chapter
  const book = await Book.findById(parentThread.book);
  await assertCanAccessBookPage({
    book,
    user: req.user,
    pageNumber: 1,
    errorMessage: 'Purchase or subscription required to reply',
  });

  // Create reply
  const reply = await ChapterForum.create({
    book: parentThread.book,
    chapter: parentThread.chapter,
    title: `Re: ${parentThread.title}`,
    content,
    author: req.user.id,
    parentThread: parentThread._id,
  });

  const populated = await reply.populate([
    { path: 'author', select: 'name phone' },
  ]);

  res.status(201).json(
    new ApiResponse(201, { reply: populated }, 'Reply posted')
  );
});

/**
 * @desc    Get discussion threads for a chapter
 * @route   GET /api/forum/chapters/:bookId/:chapter
 * @access  Public (but shows only active threads)
 */
const getChapterThreads = asyncHandler(async (req, res) => {
  const { bookId, chapter } = req.params;
  const { page = 1, limit = 10, sort = 'recent' } = req.query;

  const book = await findBookBySlugOrId(bookId);
  if (!book) {
    throw new ApiError(404, 'Book not found');
  }

  const chapterNum = parseInt(chapter);
  if (isNaN(chapterNum) || chapterNum < 1) {
    throw new ApiError(400, 'Chapter must be a positive number');
  }

  // Build sort object
  let sortObj = { createdAt: -1 }; // default: recent
  if (sort === 'upvotes') {
    sortObj = { 'upvotes.count': -1, createdAt: -1 };
  } else if (sort === 'answered') {
    sortObj = { isAnswered: -1, 'upvotes.count': -1, createdAt: -1 };
  }

  // Get threads (top-level only, no replies)
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const threads = await ChapterForum.find({
    book: book._id,
    chapter: chapterNum,
    parentThread: null, // Only top-level threads
    status: 'active',
  })
    .sort(sortObj)
    .skip(skip)
    .limit(parseInt(limit))
    .populate('author', 'name phone earnedBadges')
    .populate('acceptedAnswer');

  const total = await ChapterForum.countDocuments({
    book: book._id,
    chapter: chapterNum,
    parentThread: null,
    status: 'active',
  });

  res.status(200).json(
    new ApiResponse(200, {
      threads,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    })
  );
});

/**
 * @desc    Get replies to a thread
 * @route   GET /api/forum/threads/:threadId/replies
 * @access  Public
 */
const getThreadReplies = asyncHandler(async (req, res) => {
  const { threadId } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const thread = await ChapterForum.findOne({
    _id: threadId,
    parentThread: null,
    status: 'active',
  });

  if (!thread) {
    throw new ApiError(404, 'Thread not found');
  }

  // Increment view count
  await ChapterForum.updateOne({ _id: threadId }, { $inc: { views: 1 } });

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const replies = await ChapterForum.find({
    parentThread: threadId,
    status: 'active',
  })
    .sort({ isAnswered: -1, 'upvotes.count': -1, createdAt: 1 })
    .skip(skip)
    .limit(parseInt(limit))
    .populate('author', 'name phone earnedBadges');

  const total = await ChapterForum.countDocuments({
    parentThread: threadId,
    status: 'active',
  });

  res.status(200).json(
    new ApiResponse(200, {
      thread,
      replies,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    })
  );
});

/**
 * @desc    Upvote a thread or reply
 * @route   POST /api/forum/posts/:postId/upvote
 * @access  Private
 */
const upvotePost = asyncHandler(async (req, res) => {
  const { postId } = req.params;
  const userId = req.user.id;

  const post = await ChapterForum.findById(postId);
  if (!post) {
    throw new ApiError(404, 'Post not found');
  }

  // Check if user already upvoted
  const alreadyUpvoted = post.upvotes.users.includes(userId);

  let updated;
  if (alreadyUpvoted) {
    // Remove upvote
    updated = await ChapterForum.findByIdAndUpdate(
      postId,
      {
        $pull: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': -1 },
      },
      { new: true }
    ).populate('author', 'name phone');
  } else {
    // Add upvote
    updated = await ChapterForum.findByIdAndUpdate(
      postId,
      {
        $push: { 'upvotes.users': userId },
        $inc: { 'upvotes.count': 1 },
      },
      { new: true }
    ).populate('author', 'name phone');
  }

  res.status(200).json(
    new ApiResponse(200, { post: updated }, 'Vote updated')
  );
});

/**
 * @desc    Mark a reply as accepted answer
 * @route   POST /api/forum/threads/:threadId/accept-answer/:replyId
 * @access  Private (thread author only)
 */
const acceptAnswer = asyncHandler(async (req, res) => {
  const { threadId, replyId } = req.params;

  const thread = await ChapterForum.findOne({
    _id: threadId,
    parentThread: null,
    author: req.user.id, // Only thread author can accept
  });

  if (!thread) {
    throw new ApiError(404, 'Thread not found or you are not the author');
  }

  const reply = await ChapterForum.findOne({
    _id: replyId,
    parentThread: threadId,
  });

  if (!reply) {
    throw new ApiError(404, 'Reply not found');
  }

  // Update thread
  const updated = await ChapterForum.findByIdAndUpdate(
    threadId,
    {
      isAnswered: true,
      acceptedAnswer: replyId,
    },
    { new: true }
  );

  // Award points to reply author (future gamification hook)
  // await awardPoints(reply.author, 'helpful_answer', 10);

  res.status(200).json(
    new ApiResponse(200, { thread: updated }, 'Answer accepted')
  );
});

module.exports = {
  createThread,
  replyToThread,
  getChapterThreads,
  getThreadReplies,
  upvotePost,
  acceptAnswer,
};
