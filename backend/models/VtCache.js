/**
 * VtCache.js — VirusTotal result cache
 *
 * Caches VT scan results keyed by a SHA-256 hash of the URL.
 * TTL index automatically expires documents after 24 hours.
 * This avoids burning through the free-tier quota (500 req/day)
 * on repeated scans of the same URL.
 */
const mongoose = require('mongoose');

const VtCacheSchema = new mongoose.Schema({
  // SHA-256 hex digest of the URL (primary lookup key)
  urlHash: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },

  // The original URL (for debugging/logging)
  url: {
    type: String,
    required: true,
  },

  // The full VT result object returned by checkVirusTotal()
  vtResult: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },

  // Timestamp used by the TTL index for auto-expiry
  cachedAt: {
    type: Date,
    default: Date.now,
  },
});

// Auto-delete documents after 24 hours
VtCacheSchema.index({ cachedAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('VtCache', VtCacheSchema);
