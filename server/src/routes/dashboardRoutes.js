const express = require('express');
const { getStudentDashboard } = require('../controllers/dashboardController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/student', getStudentDashboard);

module.exports = router;
