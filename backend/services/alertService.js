const Threat = require('../models/Threat');
const logger = require('../config/logger');

const ALERT_THRESHOLD = parseInt(process.env.ALERT_RISK_THRESHOLD) || 70;

/**
 * Check if a threat should generate an alert and emit via Socket.IO
 */
const processAlert = async (threat, io) => {
  if (threat.riskScore >= ALERT_THRESHOLD) {
    // Mark as alert in DB
    threat.isAlert = true;
    await threat.save();

    const alertPayload = {
      id: threat._id,
      type: threat.type,
      riskScore: threat.riskScore,
      riskLevel: threat.riskLevel,
      threatClassification: threat.threatClassification,
      summary: threat.explanation?.summary,
      timestamp: threat.createdAt,
      suggestedActions: threat.suggestedActions?.slice(0, 2),
    };

    // Emit to all subscribers
    if (io) {
      io.to('alerts-room').emit('new-alert', alertPayload);
      logger.info(`🚨 Alert emitted for threat ${threat._id} (score: ${threat.riskScore})`);
    }

    return alertPayload;
  }
  return null;
};

/**
 * Get unacknowledged alerts
 */
const getPendingAlerts = async (limit = 20) => {
  return await Threat.find({
    isAlert: true,
    alertAcknowledged: false,
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('type riskScore riskLevel threatClassification explanation.summary createdAt');
};

/**
 * Acknowledge an alert
 */
const acknowledgeAlert = async (alertId) => {
  const threat = await Threat.findByIdAndUpdate(
    alertId,
    { alertAcknowledged: true },
    { new: true }
  );
  return threat;
};

module.exports = { processAlert, getPendingAlerts, acknowledgeAlert };
