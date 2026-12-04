// routes/anomalyRoutes.js
const express = require('express');
const router = express.Router();
const { detectAnomalyHandler } = require('../controllers/anomalyController');
const { optionalAuth } = require('../middleware/authMiddleware');
router.post('/', optionalAuth, detectAnomalyHandler);
module.exports = router;
