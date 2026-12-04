// routes/urlRoutes.js
const express = require('express');
const router = express.Router();
const { analyzeUrlHandler } = require('../controllers/urlController');
const { optionalAuth } = require('../middleware/authMiddleware');
router.post('/', optionalAuth, analyzeUrlHandler);
module.exports = router;
