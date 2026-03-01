const express = require('express');
const router = express.Router();
const { createHighlight, getHighlights, updateHighlight, deleteHighlight } = require('../controllers/highlightController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.post('/:bookId', createHighlight);
router.get('/:bookId', getHighlights);
router.put('/:id', updateHighlight);
router.delete('/:id', deleteHighlight);

module.exports = router;
