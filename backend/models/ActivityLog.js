const mongoose = require('mongoose');

const ActivityLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: ['ANALYZE_URL', 'ANALYZE_TEXT', 'ANALYZE_MEDIA', 'DETECT_ANOMALY', 'ALERT_ACK', 'VIEW_HISTORY', 'SCAN_FILE'],
  },
  threatId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Threat',
  },
  // Optional user association — null for anonymous sessions
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  userIp: String,
  sessionId: String,
  userAgent: String,
  details: mongoose.Schema.Types.Mixed,
  duration: Number, // ms
}, {
  timestamps: true,
});

ActivityLogSchema.index({ createdAt: -1 });
ActivityLogSchema.index({ action: 1 });
ActivityLogSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', ActivityLogSchema);
