const express = require('express');
const router = express.Router();
const { getAlerts, ackAlert, ackAllAlerts } = require('../controllers/historyController');

router.get('/', getAlerts);
router.patch('/:id/acknowledge', ackAlert);
router.patch('/acknowledge-all', ackAllAlerts);

module.exports = router;
