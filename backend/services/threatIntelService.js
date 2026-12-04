/**
 * threatIntelService.js — Multi-source threat intelligence aggregator
 *
 * Integrates open threat intelligence feeds:
 * 1. Abuse.ch URLhaus API (Malware distribution URLs)
 * 2. In-memory threat feed cache
 */

const axios = require('axios');
const logger = require('../config/logger');

// Lightweight in-memory cache for URLhaus results (TTL 12 hours)
const threatCache = new Map();
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * Check Abuse.ch URLhaus API for known malware payload hosting
 */
async function checkURLhaus(targetUrl) {
  try {
    const cached = threatCache.get(targetUrl);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    // URLhaus expects payload url=<encoded_url> via POST form-urlencoded
    const params = new URLSearchParams();
    params.append('url', targetUrl);

    const response = await axios.post('https://urlhaus-api.abuse.ch/v1/url/', params, {
      timeout: 3500,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const data = response.data;
    let result = {
      status: 'ok',
      listed: false,
      threat: null,
      score: 0,
      reason: 'Not listed in URLhaus malware database',
    };

    if (data && data.query_status === 'ok' && data.url_status === 'online') {
      result = {
        status: 'ok',
        listed: true,
        threat: data.threat || 'malware_download',
        score: 85,
        reporter: data.reporter,
        tags: data.tags || [],
        reason: `Flagged in URLhaus threat feed as ${data.threat || 'malware host'}`,
      };
    } else if (data && data.query_status === 'ok' && data.url_status === 'offline') {
      result = {
        status: 'ok',
        listed: true,
        threat: data.threat || 'inactive_malware_host',
        score: 60,
        tags: data.tags || [],
        reason: 'Urlhaus history shows domain previously hosted malware payloads',
      };
    }

    threatCache.set(targetUrl, { timestamp: Date.now(), data: result });
    return result;
  } catch (error) {
    logger.warn(`URLhaus API check skipped: ${error.message}`);
    return {
      status: 'error',
      listed: false,
      score: 0,
      reason: 'URLhaus check unavailable',
    };
  }
}

module.exports = { checkURLhaus };
