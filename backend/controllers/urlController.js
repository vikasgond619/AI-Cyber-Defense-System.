const { v4: uuidv4 } = require('uuid');
const { analyzeUrl, checkVirusTotal } = require('../services/urlService');
const { analyzeUrlWithML } = require('../services/mlService');
const { computeRiskScore } = require('../services/scoringService');
const { generateExplanation, getRiskLevel } = require('../services/openaiService');
const { processAlert } = require('../services/alertService');
const Threat = require('../models/Threat');
const ActivityLog = require('../models/ActivityLog');
const logger = require('../config/logger');

// ── Step 2: URL extraction regex ─────────────────────────────────────────────
// Extracts every http(s):// URL substring from arbitrary text input.
// This replaces the old anchored validation-only regex that rejected embedded URLs.
const URL_EXTRACT_REGEX = /(https?:\/\/[^\s"'<>[\]()]+)/gi;

/**
 * Extract all URLs embedded in a raw text input.
 * Returns an array of raw URL strings (may include trailing punctuation
 * which we strip with a light cleanup).
 */
function extractUrls(rawInput) {
  const matches = rawInput.match(URL_EXTRACT_REGEX) || [];
  // Strip trailing punctuation chars that are not part of the URL path
  return matches.map((u) => u.replace(/[.,;:!?)"']+$/, ''));
}

/**
 * Basic URL sanity check — ensures what we extracted is actually parseable.
 * Not a strict validator: we trust the extraction regex for format.
 */
function isParseableUrl(url) {
  try {
    new URL(url.startsWith('http') ? url : 'https://' + url);
    return true;
  } catch {
    return false;
  }
}

// ── Step 1: Background worker that finishes slow analysis and emits via Socket.IO ──
/**
 * Runs after the HTTP response has already been sent.
 * Performs: Google Safe Browsing + ML scoring + OpenAI explanation + DB save + alert.
 * When done, emits 'url-scan-complete' to the specific scanId room so the
 * frontend UrlAnalyzer can update its UI with the full result.
 */
async function runBackgroundAnalysis({ scanId, url, sessionId, userIp, userAgent, userId, io, heuristicResult, vtResult }) {
  try {
    logger.info(`[${scanId}] Background analysis started for: ${url.substring(0, 80)}`);
    const startTime = Date.now();

    // ── Background Step B1: ML prediction (sync, fast) ─────────────────────
    const mlResult = analyzeUrlWithML(url);

    // ── Background Step B2: Poll VT for result if it was pending ─────────────
    // When VT hasn't seen a URL before, checkVirusTotal() submits it and
    // returns pending_first_scan. Without polling, VT's result is lost.
    // We retry up to 6 times (every 10s = 60s max) to fetch the real report.
    let resolvedVtResult = vtResult;

    if (vtResult && vtResult.status === 'pending_first_scan') {
      logger.info(`[${scanId}] VT pending — polling for result (up to 60s)...`);
      const MAX_POLLS = 6;
      const POLL_INTERVAL_MS = 10000;

      for (let attempt = 1; attempt <= MAX_POLLS; attempt++) {
        await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
        try {
          const polled = await checkVirusTotal(url);
          if (polled && polled.status !== 'pending_first_scan') {
            resolvedVtResult = polled;
            logger.info(`[${scanId}] VT result arrived on attempt ${attempt}: ${polled.status} (score: ${polled.score})`);
            break;
          }
          logger.info(`[${scanId}] VT poll attempt ${attempt}/${MAX_POLLS}: still pending...`);
        } catch (pollErr) {
          logger.warn(`[${scanId}] VT poll attempt ${attempt} failed: ${pollErr.message}`);
        }
      }
    }

    const vtIndicator = resolvedVtResult && resolvedVtResult.status !== 'not_configured' && resolvedVtResult.status !== 'pending_first_scan'
      ? resolvedVtResult.score
      : 0;
    const hasApiData = vtIndicator > 0;

    const apiIndicators = [];
    if (resolvedVtResult && resolvedVtResult.score > 0 && resolvedVtResult.status !== 'pending_first_scan') {
      apiIndicators.push({
        indicator: 'VirusTotal Scan',
        weight: resolvedVtResult.score,
        description: resolvedVtResult.reason,
        source: 'virustotal',
      });
    }

    // ── Background Step B3: Weighted scoring ───────────────────────────────
    const scoring = computeRiskScore({
      heuristicScore: heuristicResult.riskScore,
      heuristicReasons: heuristicResult.indicators.filter((i) => !i.source).map((i) => i.description),
      mlScore: mlResult.mlScore,
      mlPrediction: mlResult.prediction,
      mlTopFeatures: mlResult.topFeatures,
      apiScore: vtIndicator,
      apiReasons: apiIndicators.map((i) => i.description),
      hasApiData,
      input: url,
    });

    // ── Background Step B4: AI explanation ────────────────────────────────
    const aiExplanation = await generateExplanation({
      type: 'URL',
      input: { url },
      riskScore: scoring.riskScore,
      indicators: heuristicResult.indicators,
      threats: heuristicResult.threats,
    });

    const riskLevel = getRiskLevel(scoring.riskScore);

    // ── Background Step B5: Save to MongoDB ───────────────────────────────
    const threat = new Threat({
      type: 'URL',
      input: { url },
      riskScore: scoring.riskScore,
      riskLevel,
      threatClassification: scoring.threatType,
      threatCategories: heuristicResult.indicators.map((i) => ({
        name: i.indicator,
        confidence: Math.min(i.weight / 100, 1),
        description: i.description,
      })),
      explanation: {
        summary: aiExplanation.summary,
        details: aiExplanation.details || [],
        technicalFindings: aiExplanation.technicalFindings || [],
      },
      suggestedActions: aiExplanation.suggestedActions || [],
      indicators: heuristicResult.indicators,
      metadata: {
        processingTime: Date.now() - startTime,
        modelVersion: '2.1.0',
        analysisId: scanId,
      },
      userIp,
      sessionId,
      userId: userId || null,
      isAnonymous: !userId,
    });

    await threat.save();

    // ── Background Step B6: Emit alert if high-risk ──────────────────────
    await processAlert(threat, io);

    await ActivityLog.create({
      action: 'ANALYZE_URL',
      threatId: threat._id,
      userId: userId || null,
      userIp,
      sessionId,
      userAgent,
      details: { url: url.substring(0, 100), async: true },
      duration: Date.now() - startTime,
    });

    // ── Background Step B7: Emit full result to the client ───────────────
    // The frontend listens on 'url-scan-complete' with { scanId } to match
    // the result to the original submission.
    const fullResult = {
      success: true,
      scanId,
      type: 'URL',
      input: { url },
      riskScore: scoring.riskScore,
      riskLevel,
      threatType: scoring.threatType,
      reasons: scoring.reasons,
      breakdown: scoring.breakdown,
      mlResult: {
        prediction: mlResult.prediction,
        confidence: mlResult.confidence,
        mlScore: mlResult.mlScore,
        topFeatures: mlResult.topFeatures,
      },
      apiSources: {
        ...heuristicResult.apiSources,
        virusTotal: resolvedVtResult || heuristicResult.apiSources?.virusTotal,
      },

      threatClassification: scoring.threatType,
      explanation: {
        summary: aiExplanation.summary,
        details: aiExplanation.details,
        technicalFindings: aiExplanation.technicalFindings,
      },
      indicators: heuristicResult.indicators,
      suggestedActions: aiExplanation.suggestedActions,
      parsedComponents: heuristicResult.parsedComponents,
      processingTime: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      id: threat._id,
    };

    if (io) {
      // Emit to the specific scan's room so only the requesting client receives it
      io.to(`scan-${scanId}`).emit('url-scan-complete', fullResult);
      logger.info(`[${scanId}] Background analysis complete. Emitted url-scan-complete. Risk: ${scoring.riskScore}/100`);
    }

  } catch (err) {
    logger.error(`[${scanId}] Background analysis failed: ${err.message}`);
    if (io) {
      io.to(`scan-${scanId}`).emit('url-scan-complete', {
        success: false,
        scanId,
        error: 'Background analysis failed: ' + err.message,
      });
    }
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────

const analyzeUrlHandler = async (req, res) => {
  const { url: rawInput } = req.body;

  // ── Step 2: Input presence check ─────────────────────────────────────────
  if (!rawInput || typeof rawInput !== 'string') {
    return res.status(400).json({ error: 'URL is required' });
  }
  const trimmedInput = rawInput.trim();
  if (trimmedInput.length === 0) {
    return res.status(400).json({ error: 'URL cannot be empty' });
  }
  if (trimmedInput.length > 5000) {
    return res.status(400).json({ error: 'Input exceeds maximum length of 5000 characters' });
  }

  // ── Step 2: Extract URLs from arbitrary text input ────────────────────────
  // This handles both clean standalone URLs and URLs embedded in sentences.
  let urlsToScan = extractUrls(trimmedInput).filter(isParseableUrl);

  // Fallback: if input had no http scheme, try treating whole input as a URL
  if (urlsToScan.length === 0) {
    const withScheme = trimmedInput.startsWith('http') ? trimmedInput : `https://${trimmedInput}`;
    if (isParseableUrl(withScheme)) {
      urlsToScan = [withScheme];
    }
  }

  // No valid URLs found at all
  if (urlsToScan.length === 0) {
    return res.status(400).json({
      error: 'No valid URL found in input. Please include a URL starting with http:// or https://',
    });
  }

  // De-duplicate
  urlsToScan = [...new Set(urlsToScan)];

  const io = req.app.get('io');
  const sessionId = req.headers['x-session-id'] || 'anonymous';
  const userIp = req.ip;
  const userAgent = req.headers['user-agent'];
  const userId = req.user?.id || null;

  // ── Multiple URLs: analyze each, return array of scanIds ─────────────────
  if (urlsToScan.length > 1) {
    const queued = [];

    for (const url of urlsToScan) {
      const scanId = uuidv4();
      logger.info(`[${scanId}] Queuing URL (multi-extract): ${url.substring(0, 80)}`);

      // Run heuristics synchronously (fast, no API calls)
      const heuristicResult = await analyzeUrl(url);
      const vtResult = heuristicResult.apiSources?.virusTotal;

      queued.push({
        scanId,
        url,
        status: 'queued',
        vtStatus: vtResult?.status || 'not_configured',
        heuristicRiskScore: heuristicResult.riskScore,
        heuristicIndicators: heuristicResult.indicators,
        parsedComponents: heuristicResult.parsedComponents,
      });

      // Fire-and-forget background job for each URL
      setImmediate(() =>
        runBackgroundAnalysis({ scanId, url, sessionId, userIp, userAgent, userId, io, heuristicResult, vtResult })
      );
    }

    return res.json({
      success: true,
      multi: true,
      count: queued.length,
      scans: queued,
      message: `${queued.length} URLs extracted and queued. Results will arrive via Socket.IO event 'url-scan-complete'.`,
    });
  }

  // ── Single URL path ───────────────────────────────────────────────────────
  const url = urlsToScan[0];
  const scanId = uuidv4();
  logger.info(`[${scanId}] Queuing URL: ${url.substring(0, 100)}`);

  // ── Step 1: Run heuristics synchronously (always fast, no API blocking) ──
  // analyzeUrl() now also kicks off VT (which returns immediately — either
  // cached, report-found, or pending_first_scan — no 2s sleep).
  const heuristicResult = await analyzeUrl(url);
  const vtResult = heuristicResult.apiSources?.virusTotal;

  // ── Step 1: Return IMMEDIATELY with queued status + heuristic preview ─────
  // The client joins room `scan-{scanId}` and waits for 'url-scan-complete'.
  res.json({
    success: true,
    scanId,
    status: 'queued',
    type: 'URL',
    input: { url },
    // Heuristic preview — useful to show something instantly in the UI
    heuristicRiskScore: heuristicResult.riskScore,
    heuristicIndicators: heuristicResult.indicators,
    parsedComponents: heuristicResult.parsedComponents,
    // Step 4: transparent source status visible immediately
    apiSources: heuristicResult.apiSources,
    message: "Heuristic scan complete. Full analysis (ML + AI explanation) running in background — listen for Socket.IO event 'url-scan-complete'.",
    timestamp: new Date().toISOString(),
  });

  // ── Step 1: Fire-and-forget background job ────────────────────────────────
  // setImmediate defers to the next event-loop iteration, after res.json() flushes.
  setImmediate(() =>
    runBackgroundAnalysis({ scanId, url, sessionId, userIp, userAgent, userId, io, heuristicResult, vtResult })
  );
};

module.exports = { analyzeUrlHandler };
