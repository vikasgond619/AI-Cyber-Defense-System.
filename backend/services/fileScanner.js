/**
 * fileScanner.js — File vulnerability scanning service
 *
 * Pipeline:
 *   1. ClamAV (via clamscan npm) — real antivirus engine
 *   2. File structure heuristics — magic bytes, entropy, suspicious patterns
 *   3. Metadata analysis — file type mismatch, embedded content
 *
 * Supports: PDF, EXE, DOC/DOCX, ZIP, JS, PY, SH, and more
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const logger = require('../config/logger');

// ── File type signatures (magic bytes) ───────────────────────────────────────
const MAGIC_BYTES = {
  'PDF':  { bytes: [0x25, 0x50, 0x44, 0x46], ext: '.pdf' },
  'EXE':  { bytes: [0x4D, 0x5A], ext: '.exe' },
  'ZIP':  { bytes: [0x50, 0x4B, 0x03, 0x04], ext: '.zip' },
  'DOCX': { bytes: [0x50, 0x4B, 0x03, 0x04], ext: '.docx' }, // DOCX is a ZIP
  'DOC':  { bytes: [0xD0, 0xCF, 0x11, 0xE0], ext: '.doc' },
  'ELF':  { bytes: [0x7F, 0x45, 0x4C, 0x46], ext: '' },      // Linux executable
  'JAR':  { bytes: [0x50, 0x4B, 0x03, 0x04], ext: '.jar' },
};

// Dangerous file extensions
const DANGEROUS_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.com', '.scr', '.pif', '.vbs', '.vbe',
  '.js', '.jse', '.wsf', '.wsh', '.ps1', '.ps2', '.msi', '.dll',
  '.sys', '.drv', '.bin', '.run', '.sh', '.bash', '.zsh',
  '.jar', '.class', '.py', '.rb', '.pl', '.php',
]);

const MEDIUM_RISK_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.zip', '.rar', '.7z', '.tar', '.gz', '.iso', '.img',
  '.html', '.htm', '.svg', '.xml',
]);

// Suspicious strings to search in file content
const SUSPICIOUS_STRINGS = [
  { pattern: /eval\s*\(/gi,                    score: 25, name: 'eval() call — code execution' },
  { pattern: /exec\s*\(/gi,                    score: 25, name: 'exec() call — command execution' },
  { pattern: /shell_exec|system\s*\(/gi,       score: 30, name: 'Shell execution function' },
  { pattern: /base64_decode|atob\s*\(/gi,      score: 20, name: 'Base64 decode — obfuscation' },
  { pattern: /powershell|cmd\.exe/gi,          score: 35, name: 'PowerShell/CMD reference' },
  { pattern: /wget\s+http|curl\s+http/gi,      score: 30, name: 'Remote download command' },
  { pattern: /\/etc\/passwd|\/etc\/shadow/gi,  score: 40, name: 'Unix credential file access' },
  { pattern: /HKEY_LOCAL_MACHINE|RegOpenKey/gi,score: 25, name: 'Windows registry manipulation' },
  { pattern: /CreateRemoteThread|VirtualAlloc/gi, score: 40, name: 'Process injection API' },
  { pattern: /WScript\.Shell|ActiveXObject/gi, score: 35, name: 'Windows Script Host abuse' },
  { pattern: /document\.write\s*\(/gi,         score: 20, name: 'Dynamic HTML injection' },
  { pattern: /<script[^>]*src\s*=/gi,          score: 20, name: 'External script loading' },
  { pattern: /iframe[^>]*src\s*=/gi,           score: 20, name: 'Hidden iframe' },
  { pattern: /bitcoin|monero|ethereum/gi,      score: 15, name: 'Cryptocurrency reference' },
  { pattern: /ransomware|encrypt.*files/gi,    score: 50, name: 'Ransomware keyword' },
  { pattern: /keylogger|keystroke/gi,          score: 45, name: 'Keylogger reference' },
  { pattern: /botnet|c2server|command.control/gi, score: 45, name: 'Botnet/C2 reference' },
];

// ── ClamAV Integration ────────────────────────────────────────────────────────

let NodeClam = null;
let clamAvAvailable = false;

const initClamAV = async () => {
  try {
    NodeClam = require('clamscan');
    const clam = await new NodeClam().init({
      removeInfected: false,
      quarantineInfected: false,
      scanLog: null,
      debugMode: false,
      fileList: null,
      scanRecursively: false,
      clamscan: { active: true, scanArchives: true },
      clamdscan: { active: false },
    });
    clamAvAvailable = true;
    logger.info('ClamAV initialized successfully');
    return clam;
  } catch (err) {
    logger.warn(`ClamAV not available: ${err.message}. Using heuristic scanning only.`);
    clamAvAvailable = false;
    return null;
  }
};

// Try to init ClamAV on module load
let clamInstance = null;
initClamAV().then((c) => { clamInstance = c; });

// ── Entropy calculation (high entropy = encrypted/packed = suspicious) ────────

const calculateEntropy = (buffer) => {
  const freq = new Array(256).fill(0);
  for (const byte of buffer) freq[byte]++;
  let entropy = 0;
  for (const f of freq) {
    if (f > 0) {
      const p = f / buffer.length;
      entropy -= p * Math.log2(p);
    }
  }
  return entropy; // Max 8.0 for random data
};

// ── Main file scanning function ───────────────────────────────────────────────

const scanFile = async (filePath, originalName, mimeType) => {
  const startTime = Date.now();
  const indicators = [];
  let riskScore = 0;
  const findings = [];
  const recommendations = [];

  try {
    const stats = fs.statSync(filePath);
    const fileSizeBytes = stats.size;
    const fileSizeMB = fileSizeBytes / (1024 * 1024);
    const ext = path.extname(originalName).toLowerCase();

    // ── ClamAV scan ──────────────────────────────────────────────────────────
    let clamResult = null;
    if (clamInstance) {
      try {
        const { isInfected, viruses } = await clamInstance.scanFile(filePath);
        clamResult = { isInfected, viruses: viruses || [] };

        if (isInfected) {
          riskScore += 95;
          const virusNames = viruses.join(', ');
          indicators.push({ indicator: 'ClamAV Detection', weight: 95, description: `ClamAV detected: ${virusNames}` });
          findings.push(`🦠 Malware detected by ClamAV: ${virusNames}`);
          recommendations.push('Delete this file immediately', 'Run a full system scan', 'Do not execute or open this file');
        } else {
          indicators.push({ indicator: 'ClamAV Scan', weight: 0, description: 'ClamAV: No known malware signatures detected' });
          findings.push('✅ ClamAV: No known malware signatures found');
        }
      } catch (clamErr) {
        logger.warn(`ClamAV scan error: ${clamErr.message}`);
      }
    }

    // ── File extension risk ──────────────────────────────────────────────────
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      const extScore = 35;
      riskScore += extScore;
      indicators.push({ indicator: 'Dangerous File Extension', weight: extScore, description: `Extension "${ext}" can execute code — high risk` });
      findings.push(`⚠️ Dangerous extension: ${ext} files can execute malicious code`);
      recommendations.push(`Avoid opening ${ext} files from untrusted sources`);
    } else if (MEDIUM_RISK_EXTENSIONS.has(ext)) {
      const extScore = 10;
      riskScore += extScore;
      indicators.push({ indicator: 'Medium-Risk Extension', weight: extScore, description: `Extension "${ext}" can contain embedded macros or scripts` });
    }

    // ── Magic byte verification (file type mismatch) ─────────────────────────
    const buffer = fs.readFileSync(filePath);
    let detectedType = 'UNKNOWN';
    for (const [type, { bytes }] of Object.entries(MAGIC_BYTES)) {
      if (bytes.every((b, i) => buffer[i] === b)) {
        detectedType = type;
        break;
      }
    }

    const claimedExt = ext.replace('.', '').toUpperCase();
    if (detectedType !== 'UNKNOWN' && !detectedType.includes(claimedExt) && claimedExt !== detectedType) {
      // File extension doesn't match actual content
      if (detectedType === 'EXE' || detectedType === 'ELF') {
        riskScore += 50;
        indicators.push({ indicator: 'File Type Mismatch', weight: 50, description: `File claims to be ${ext} but is actually an executable (${detectedType})` });
        findings.push(`🚨 File type mismatch: Disguised as ${ext} but is actually ${detectedType}`);
        recommendations.push('This file is disguised — do not open or execute');
      }
    }

    // ── Entropy analysis ─────────────────────────────────────────────────────
    const sampleSize = Math.min(buffer.length, 65536); // First 64KB
    const entropy = calculateEntropy(buffer.slice(0, sampleSize));

    if (entropy > 7.5) {
      riskScore += 25;
      indicators.push({ indicator: 'High Entropy', weight: 25, description: `Entropy: ${entropy.toFixed(2)}/8.0 — file appears encrypted or packed (common in malware)` });
      findings.push(`🔐 High entropy (${entropy.toFixed(2)}/8.0) — content appears encrypted or compressed`);
    } else if (entropy > 7.0) {
      riskScore += 10;
      indicators.push({ indicator: 'Elevated Entropy', weight: 10, description: `Entropy: ${entropy.toFixed(2)}/8.0 — slightly elevated` });
    }

    // ── String analysis (for text-readable files) ────────────────────────────
    if (fileSizeMB < 10) { // Only scan files < 10MB for strings
      const content = buffer.toString('utf8', 0, Math.min(buffer.length, 1024 * 1024)); // First 1MB as text

      for (const { pattern, score: s, name } of SUSPICIOUS_STRINGS) {
        const matches = content.match(pattern);
        if (matches) {
          riskScore += s;
          indicators.push({ indicator: name, weight: s, description: `Found ${matches.length} occurrence(s) of: ${name}` });
          findings.push(`⚠️ Suspicious pattern: ${name} (${matches.length} occurrence${matches.length > 1 ? 's' : ''})`);
        }
      }
    }

    // ── PDF-specific checks ──────────────────────────────────────────────────
    if (ext === '.pdf' || detectedType === 'PDF') {
      const pdfContent = buffer.toString('binary');
      if (/\/JavaScript|\/JS\s/i.test(pdfContent)) {
        riskScore += 40;
        indicators.push({ indicator: 'PDF JavaScript', weight: 40, description: 'PDF contains JavaScript — can execute malicious code' });
        findings.push('🚨 PDF contains embedded JavaScript — high risk');
        recommendations.push('Do not open this PDF — it contains executable JavaScript');
      }
      if (/\/Launch|\/OpenAction/i.test(pdfContent)) {
        riskScore += 35;
        indicators.push({ indicator: 'PDF Auto-Action', weight: 35, description: 'PDF has auto-launch or auto-open action' });
        findings.push('⚠️ PDF has auto-execute action on open');
      }
      if (/\/EmbeddedFile/i.test(pdfContent)) {
        riskScore += 20;
        indicators.push({ indicator: 'PDF Embedded File', weight: 20, description: 'PDF contains embedded files' });
        findings.push('📎 PDF contains embedded files — verify before opening');
      }
    }

    // ── Office document macro checks ─────────────────────────────────────────
    if (['.doc', '.xls', '.ppt'].includes(ext)) {
      const docContent = buffer.toString('binary');
      if (/AutoOpen|AutoExec|Document_Open|Workbook_Open/i.test(docContent)) {
        riskScore += 45;
        indicators.push({ indicator: 'Office Auto-Macro', weight: 45, description: 'Document contains auto-executing macro' });
        findings.push('🚨 Office document has auto-executing macro — disable macros before opening');
        recommendations.push('Open with macros disabled', 'Scan with updated antivirus');
      }
    }

    // ── File size anomalies ──────────────────────────────────────────────────
    if (fileSizeBytes === 0) {
      riskScore += 15;
      indicators.push({ indicator: 'Empty File', weight: 15, description: 'File has zero bytes — possibly a dropper placeholder' });
    }

    // ── Compute SHA256 hash ──────────────────────────────────────────────────
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');

    // ── Default recommendations ──────────────────────────────────────────────
    if (recommendations.length === 0) {
      if (riskScore >= 60) {
        recommendations.push('Do not open or execute this file', 'Submit to VirusTotal for additional analysis', 'Quarantine and report to security team');
      } else if (riskScore >= 30) {
        recommendations.push('Proceed with caution', 'Ensure antivirus is up to date', 'Verify file source before opening');
      } else {
        recommendations.push('File appears safe', 'Keep antivirus updated', 'Only open files from trusted sources');
      }
    }

    const finalScore = Math.min(riskScore, 100);
    let riskLevel;
    if (finalScore >= 60) riskLevel = 'MALICIOUS';
    else if (finalScore >= 30) riskLevel = 'SUSPICIOUS';
    else riskLevel = 'SAFE';

    return {
      riskScore: finalScore,
      riskLevel,
      indicators,
      findings,
      recommendations,
      fileInfo: {
        name: originalName,
        extension: ext,
        mimeType,
        sizeBytes: fileSizeBytes,
        sizeMB: parseFloat(fileSizeMB.toFixed(2)),
        sha256: hash,
        detectedType,
        entropy: parseFloat(entropy.toFixed(2)),
      },
      clamAvUsed: !!clamInstance,
      clamResult,
      processingTime: Date.now() - startTime,
    };

  } catch (error) {
    logger.error(`File scan error: ${error.message}`);
    return {
      riskScore: 50,
      riskLevel: 'UNKNOWN',
      indicators: [{ indicator: 'Scan Error', weight: 50, description: error.message }],
      findings: ['Scan encountered an error'],
      recommendations: ['Try again or scan manually'],
      processingTime: Date.now() - startTime,
    };
  }
};

module.exports = { scanFile, clamAvAvailable };
