const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const { scanFile } = require('../services/fileScanner');
const { getRiskLevel } = require('../services/openaiService');
const { processAlert } = require('../services/alertService');
const Threat = require('../models/Threat');
const ActivityLog = require('../models/ActivityLog');
const logger = require('../config/logger');

const scanFileHandler = async (req, res) => {
  const startTime = Date.now();

  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded. Please select a file to scan.' });
  }

  const { path: filePath, mimetype, originalname, size } = req.file;
  const analysisId = uuidv4();

  logger.info(`[${analysisId}] Scanning file: ${originalname} (${mimetype}, ${size} bytes)`);

  try {
    // Run file scan
    const scanResult = await scanFile(filePath, originalname, mimetype);
    const riskLevel = getRiskLevel(scanResult.riskScore);

    // Save to MongoDB
    const threat = new Threat({
      type: 'MEDIA',
      input: {
        fileName: originalname,
        fileType: mimetype,
        fileSize: size,
        sha256: scanResult.fileInfo?.sha256,
        analysisMethod: scanResult.clamAvUsed ? 'clamav+heuristic' : 'heuristic',
      },
      riskScore: scanResult.riskScore,
      riskLevel,
      threatClassification: `File Scan — ${scanResult.riskLevel}`,
      threatCategories: scanResult.indicators.map((i) => ({
        name: i.indicator,
        confidence: Math.min(i.weight / 100, 1),
        description: i.description,
      })),
      explanation: {
        summary: `File "${originalname}" scanned. Risk: ${scanResult.riskScore}/100 (${scanResult.riskLevel})`,
        details: scanResult.findings,
        technicalFindings: scanResult.indicators.map((i) => i.description),
      },
      suggestedActions: scanResult.recommendations,
      indicators: scanResult.indicators,
      metadata: {
        processingTime: Date.now() - startTime,
        modelVersion: '2.1.0',
        analysisId,
      },
      userIp: req.ip,
      sessionId: req.headers['x-session-id'] || 'anonymous',
      userId: req.user?.id || null,
      isAnonymous: !req.user?.id,
    });

    await threat.save();

    const io = req.app.get('io');
    await processAlert(threat, io);

    await ActivityLog.create({
      action: 'ANALYZE_MEDIA',
      threatId: threat._id,
      userId: req.user?.id || null,
      userIp: req.ip,
      sessionId: req.headers['x-session-id'],
      userAgent: req.headers['user-agent'],
      details: { fileName: originalname, fileType: mimetype, fileSize: size },
      duration: Date.now() - startTime,
    });

    // Clean up temp file
    fs.unlink(filePath, (err) => {
      if (err) logger.warn(`Failed to delete temp file: ${filePath}`);
    });

    logger.info(`[${analysisId}] File scan complete. Risk: ${scanResult.riskScore}/100 (${scanResult.riskLevel})`);

    res.json({
      success: true,
      analysisId,
      type: 'FILE_SCAN',
      riskScore: scanResult.riskScore,
      riskLevel: scanResult.riskLevel,
      threatType: scanResult.riskLevel,
      fileInfo: scanResult.fileInfo,
      findings: scanResult.findings,
      indicators: scanResult.indicators,
      recommendations: scanResult.recommendations,
      clamAvUsed: scanResult.clamAvUsed,
      reasons: scanResult.indicators.filter((i) => i.weight > 0).map((i) => i.description),
      processingTime: Date.now() - startTime,
      timestamp: new Date().toISOString(),
      id: threat._id,
    });

  } catch (error) {
    if (fs.existsSync(filePath)) fs.unlink(filePath, () => {});
    throw error;
  }
};

module.exports = { scanFileHandler };
