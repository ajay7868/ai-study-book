const express = require('express');
const router = express.Router();
const { getNotifications, getUnreadCount, markRead, markAllRead } = require('../controllers/notificationController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Works for User, Vendor (via vendorAuth mapped to authMiddleware), and Admin
router.use(authMiddleware);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/read-all', markAllRead);
router.put('/:id/read', markRead);

module.exports = router;
