const express = require('express');
const router = express.Router();
const {
  teacherLogin, setPassword,
  getTeacherProfile, updateTeacherProfile,
  getMyBooks, uploadBook, updateMyBook, deleteMyBook, setBookVisibility,
  getReadsAnalytics, getOverviewAnalytics,
  getUniversityStreams, getSemesters, getCourses,
} = require('../controllers/teacherController');
const { getTeacherQA, answerQuestion, addReply } = require('../controllers/authorQAController');
const { teacherAuth } = require('../middleware/teacherMiddleware');
const { bookUpload, validateFileContent } = require('../middleware/uploadMiddleware');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateObjectId } = require('../middleware/validate');
const { addPyqTag } = require('../controllers/pyqController');

// Public
router.post('/login', authLimiter, teacherLogin);
router.post('/set-password', authLimiter, setPassword);

// Protected
router.get('/me', teacherAuth, getTeacherProfile);
router.put('/me', teacherAuth, updateTeacherProfile);

// Books
router.get('/books', teacherAuth, getMyBooks);
router.post('/books/:id/pyq', teacherAuth, validateObjectId('id'), addPyqTag);
router.post('/books', teacherAuth, bookUpload, validateFileContent, uploadBook);
router.put('/books/:id', teacherAuth, validateObjectId('id'), bookUpload, validateFileContent, updateMyBook);
router.delete('/books/:id', teacherAuth, validateObjectId('id'), deleteMyBook);
router.put('/books/:id/visibility', teacherAuth, validateObjectId('id'), setBookVisibility);

// Analytics
router.get('/analytics/reads', teacherAuth, getReadsAnalytics);
router.get('/analytics/overview', teacherAuth, getOverviewAnalytics);

// Teacher Q&A inbox
router.get('/qa', teacherAuth, getTeacherQA);
router.put('/qa/:qaId/answer', teacherAuth, validateObjectId('qaId'), answerQuestion);
router.post('/qa/:qaId/reply', teacherAuth, validateObjectId('qaId'), addReply);

// Curriculum (read-only)
router.get('/streams', teacherAuth, getUniversityStreams);
router.get('/streams/:streamId/semesters', teacherAuth, validateObjectId('streamId'), getSemesters);
router.get('/semesters/:semesterId/courses', teacherAuth, validateObjectId('semesterId'), getCourses);

module.exports = router;
