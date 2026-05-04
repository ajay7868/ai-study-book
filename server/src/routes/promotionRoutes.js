const express = require('express');
const router = express.Router();
const { getBookPromotion } = require('../controllers/promotionController');

// Public: get active promotion for a book
router.get('/book/:bookId', getBookPromotion);

module.exports = router;
