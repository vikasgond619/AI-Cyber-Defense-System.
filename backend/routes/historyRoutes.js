const express = require('express');
const router = express.Router();
const { getHistory, getThreatById, getStats, deleteHistory } = require('../controllers/historyController');
const { exportSiemLog } = require('../controllers/exportController');
const { optionalAuth } = require('../middleware/authMiddleware');

// All history routes use optionalAuth so logged-in users get their own scoped data
router.get('/', optionalAuth, getHistory);
router.get('/stats', optionalAuth, getStats);
router.get('/export/:id', optionalAuth, exportSiemLog);
router.get('/:id', optionalAuth, getThreatById);
router.delete('/', optionalAuth, deleteHistory);

module.exports = router;
