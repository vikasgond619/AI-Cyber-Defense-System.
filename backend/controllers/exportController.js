/**
 * exportController.js — Enterprise SIEM CEF & JSON Report Exporter
 */

const Threat = require('../models/Threat');
const logger = require('../config/logger');

/**
 * Export threat analysis in SIEM-compatible CEF (Common Event Format)
 * CEF:0|CyberDefend|AISecuritySuite|2.0|THREAT_DETECTED|Threat Detected|7|src=... request=... cs1=...
 */
const exportSiemLog = async (req, res) => {
  try {
    const { id } = req.params;
    let threat = null;

    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      threat = await Threat.findById(id);
    }
    if (!threat) {
      threat = await Threat.findOne({ 'metadata.analysisId': id });
    }

    if (!threat) {
      return res.status(404).json({ error: 'Threat analysis record not found' });
    }

    const format = req.query.format || 'cef';

    if (format === 'cef') {
      const severity = threat.riskScore >= 80 ? 9 : threat.riskScore >= 60 ? 7 : threat.riskScore >= 30 ? 5 : 2;
      const targetInput = threat.input?.url || threat.input?.text || 'unknown';
      const cefString = `CEF:0|CyberDefend|AISecuritySuite|2.0|${threat.type}_ANALYSIS|${threat.threatClassification}|${severity}|src=${threat.userIp || '127.0.0.1'} request=${encodeURIComponent(targetInput)} cs1Label=RiskScore cs1=${threat.riskScore} cs2Label=ThreatLevel cs2=${threat.riskLevel} act=${threat.riskScore >= 60 ? 'BLOCKED' : 'MONITORED'}`;

      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename="cyberdefend-siem-${id}.cef"`);
      return res.send(cefString);
    }

    // Default JSON export
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="cyberdefend-report-${id}.json"`);
    return res.json(threat);

  } catch (error) {
    logger.error(`Export SIEM log error: ${error.message}`);
    return res.status(500).json({ error: 'Failed to generate SIEM export report' });
  }
};

module.exports = { exportSiemLog };
