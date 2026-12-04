const express = require('express');
const router = express.Router();
const { analyzeTextHandler } = require('../controllers/textController');
const { optionalAuth } = require('../middleware/authMiddleware');
router.post('/', optionalAuth, analyzeTextHandler);
module.exports = router;
