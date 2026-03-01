const express = require('express');
const router = express.Router();
const { toggleFavorite, getFavorites } = require('../controllers/favoriteController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.post('/:bookId', authMiddleware, toggleFavorite);
router.get('/', authMiddleware, getFavorites);

module.exports = router;
