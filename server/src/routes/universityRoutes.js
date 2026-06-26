const express = require('express');
const router = express.Router();
const {
  getStreams, createStream, updateStream, deleteStream,
  getSemesters, createSemester, updateSemester, deleteSemester,
  getCourses, createCourse, updateCourse, deleteCourse,
  getTeachers, inviteTeacher, updateTeacher, removeTeacher, getTeacherActivity,
  getInviteCodes, createInviteCode, updateInviteCode, deleteInviteCode,
  getUniversityBooks, uploadUniversityBook, updateUniversityBook, deleteUniversityBook, setBookVisibility,
  getUniversityAnalytics,
} = require('../controllers/universityController');
const { vendorAuth } = require('../middleware/vendorMiddleware');
const { requireUniversity } = require('../middleware/universityMiddleware');
const { bookUpload, validateFileContent } = require('../middleware/uploadMiddleware');
const { validateObjectId } = require('../middleware/validate');

// All routes require vendor auth + university check
router.use(vendorAuth, requireUniversity);

// Streams
router.get('/streams', getStreams);
router.post('/streams', createStream);
router.put('/streams/:id', validateObjectId('id'), updateStream);
router.delete('/streams/:id', validateObjectId('id'), deleteStream);

// Semesters
router.get('/streams/:streamId/semesters', validateObjectId('streamId'), getSemesters);
router.post('/streams/:streamId/semesters', validateObjectId('streamId'), createSemester);
router.put('/semesters/:id', validateObjectId('id'), updateSemester);
router.delete('/semesters/:id', validateObjectId('id'), deleteSemester);

// Courses
router.get('/semesters/:semesterId/courses', validateObjectId('semesterId'), getCourses);
router.post('/semesters/:semesterId/courses', validateObjectId('semesterId'), createCourse);
router.put('/courses/:id', validateObjectId('id'), updateCourse);
router.delete('/courses/:id', validateObjectId('id'), deleteCourse);

// Teachers
router.get('/teachers', getTeachers);
router.post('/teachers/invite', inviteTeacher);
router.put('/teachers/:id', validateObjectId('id'), updateTeacher);
router.delete('/teachers/:id', validateObjectId('id'), removeTeacher);
router.get('/teachers/:id/activity', validateObjectId('id'), getTeacherActivity);

// Invite codes
router.get('/invite-codes', getInviteCodes);
router.post('/invite-codes', createInviteCode);
router.put('/invite-codes/:id', validateObjectId('id'), updateInviteCode);
router.delete('/invite-codes/:id', validateObjectId('id'), deleteInviteCode);

// Books
router.get('/books', getUniversityBooks);
router.post('/books', bookUpload, validateFileContent, uploadUniversityBook);
router.put('/books/:id', validateObjectId('id'), bookUpload, validateFileContent, updateUniversityBook);
router.delete('/books/:id', validateObjectId('id'), deleteUniversityBook);
router.put('/books/:id/visibility', validateObjectId('id'), setBookVisibility);

// Analytics
router.get('/analytics/overview', getUniversityAnalytics);

module.exports = router;
