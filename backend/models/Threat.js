const mongoose = require('mongoose');

const ThreatSchema = new mongoose.Schema({
  // ── User association (optional — anonymous scans allowed) ──────────────────
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },
  isAnonymous: {
    type: Boolean,
    default: true,
  },

  type: {
    type: String,
    enum: ['URL', 'TEXT', 'MEDIA', 'ANOMALY'],
    required: true,
  },
  input: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  riskScore: {
    type: Number,
    min: 0,
    max: 100,
    required: true,
  },
  riskLevel: {
    type: String,
    enum: ['SAFE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    required: true,
  },
  threatClassification: {
    type: String,
    required: true,
  },
  threatCategories: [{
    name: String,
    confidence: Number,
    description: String,
  }],
  explanation: {
    summary: String,
    details: [String],
    technicalFindings: [String],
  },
  suggestedActions: [String],
  indicators: [{
    indicator: String,
    weight: Number,
    description: String,
  }],
  metadata: {
    processingTime: Number,
    modelVersion: String,
    analysisId: String,
  },
  rawAiResponse: String,
  isAlert: {
    type: Boolean,
    default: false,
  },
  alertAcknowledged: {
    type: Boolean,
    default: false,
  },
  userIp: String,
  sessionId: String,
}, {
  timestamps: true,
});

// ── Indexes ───────────────────────────────────────────────────────────────────
ThreatSchema.index({ createdAt: -1 });
ThreatSchema.index({ riskScore: -1 });
ThreatSchema.index({ type: 1 });
ThreatSchema.index({ isAlert: 1, alertAcknowledged: 1 });
// Per-user isolation indexes
ThreatSchema.index({ userId: 1, createdAt: -1 });
ThreatSchema.index({ sessionId: 1, createdAt: -1 });

// Virtual for age
ThreatSchema.virtual('age').get(function () {
  return Date.now() - this.createdAt;
});

/**
 * Static method to get stats — scoped to a specific user (or session for guests)
 * @param {Object} options - { userId, sessionId } — at least one required for scoped stats
 * @param {boolean} options.globalStats - if true, ignore user scoping (admin use only)
 */
ThreatSchema.statics.getStats = async function ({ userId, sessionId, globalStats = false } = {}) {
  // Build the base match filter
  const matchFilter = buildUserFilter({ userId, sessionId, globalStats });

  const [total, byType, byLevel, recentAlerts, avgRiskScoreResult] = await Promise.all([
    this.countDocuments(matchFilter),
    this.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$type', count: { $sum: 1 }, avgRisk: { $avg: '$riskScore' } } },
    ]),
    this.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
    ]),
    this.countDocuments({
      ...matchFilter,
      isAlert: true,
      alertAcknowledged: false,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    }),
    this.aggregate([
      { $match: matchFilter },
      { $group: { _id: null, avg: { $avg: '$riskScore' } } },
    ]),
  ]);

  return {
    total,
    byType,
    byLevel,
    recentAlerts,
    avgRiskScore: avgRiskScoreResult[0]?.avg || 0,
  };
};

/**
 * Build a MongoDB query filter scoped to a user or session.
 * - If userId is provided: filter by userId (logged-in user)
 * - Else if sessionId is provided: filter by sessionId AND isAnonymous=true (guest session)
 * - If globalStats=true: no filter (returns all records — for admin dashboards)
 */
function buildUserFilter({ userId, sessionId, globalStats } = {}) {
  if (globalStats) return {};
  if (userId) return { userId: new mongoose.Types.ObjectId(userId) };
  if (sessionId) return { sessionId, isAnonymous: true };
  return {}; // Fallback: no filter (shouldn't normally reach here)
}

module.exports = mongoose.model('Threat', ThreatSchema);
