const express = require('express');
const router = express.Router();
const {
  createThread,
  replyToThread,
  getChapterThreads,
  getThreadReplies,
  upvotePost,
  acceptAnswer,
} = require('../controllers/forumController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Public routes
router.get('/chapters/:bookId/:chapter', getChapterThreads);
router.get('/threads/:threadId/replies', getThreadReplies);

// Authenticated routes
router.post('/threads', authMiddleware, createThread);
router.post('/threads/:threadId/reply', authMiddleware, replyToThread);
router.post('/posts/:postId/upvote', authMiddleware, upvotePost);
router.post('/threads/:threadId/accept-answer/:replyId', authMiddleware, acceptAnswer);

module.exports = router;
