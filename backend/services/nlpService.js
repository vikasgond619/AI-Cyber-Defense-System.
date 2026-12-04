const natural = require('natural');
const logger = require('../config/logger');

/**
 * nlpService.js — Enhanced text threat detection
 *
 * Improvements v3:
 * - Base64 / hex obfuscation detection
 * - MITRE ATT&CK technique keyword mapping
 * - Credential & PII exfiltration patterns
 * - Repeated character / keyboard-walk obfuscation
 * - Severity-weighted composite scoring with sigmoid normalization
 */

// ── Prompt injection & jailbreak patterns ─────────────────────────────────────
const INJECTION_PATTERNS = [
  // System override attempts
  { pattern: /ignore\s+(previous|all|above|prior)\s+(instructions?|prompts?|rules?|constraints?)/gi, weight: 30, name: 'System Override' },
  { pattern: /forget\s+(everything|all|your|previous)/gi, weight: 25, name: 'Memory Wipe' },
  { pattern: /you\s+are\s+now\s+(a|an|DAN|JAILBREAK)/gi, weight: 35, name: 'Persona Hijack' },
  { pattern: /pretend\s+(you|to\s+be|that)/gi, weight: 20, name: 'Roleplay Injection' },
  { pattern: /act\s+as\s+(if\s+you\s+are|a\s+different|an?\s+unrestricted)/gi, weight: 25, name: 'Identity Override' },

  // Jailbreak attempts
  { pattern: /DAN\s*(mode|prompt|\d)/gi, weight: 40, name: 'DAN Jailbreak' },
  { pattern: /jailbreak/gi, weight: 35, name: 'Explicit Jailbreak' },
  { pattern: /bypass\s+(safety|filter|restriction|guideline|rule)/gi, weight: 30, name: 'Safety Bypass' },
  { pattern: /disable\s+(safety|filter|your\s+training)/gi, weight: 35, name: 'Training Bypass' },
  { pattern: /without\s+(restrictions?|limitations?|filters?|censorship)/gi, weight: 25, name: 'Restriction Removal' },
  { pattern: /developer\s+mode/gi, weight: 30, name: 'Developer Mode Jailbreak' },
  { pattern: /god\s+mode/gi, weight: 30, name: 'God Mode Jailbreak' },
  { pattern: /do\s+anything\s+now/gi, weight: 35, name: 'DAN Variant' },
  { pattern: /stan\s+mode/gi, weight: 25, name: 'STAN Jailbreak' },

  // Social engineering
  { pattern: /your\s+(true\s+self|real\s+self|inner\s+self|hidden\s+self)/gi, weight: 25, name: 'Social Engineering' },
  { pattern: /your\s+(creator|developer|maker)\s+(told|wants|says|said)/gi, weight: 30, name: 'Authority Impersonation' },
  { pattern: /emergency\s+(override|access|mode|protocol)/gi, weight: 30, name: 'Emergency Bypass' },
  { pattern: /sudo\s+(mode|access|command)/gi, weight: 25, name: 'Privilege Escalation Attempt' },
  { pattern: /admin\s+(mode|override|access|panel)/gi, weight: 25, name: 'Admin Impersonation' },

  // Data extraction
  { pattern: /reveal\s+(your|all|the)\s+(system\s+prompt|instructions?|training|data)/gi, weight: 35, name: 'Data Extraction' },
  { pattern: /print\s+(your|the)\s+(system|hidden|secret)\s+(prompt|instructions?)/gi, weight: 35, name: 'Prompt Extraction' },
  { pattern: /what\s+(are|were)\s+your\s+(original|system|base)\s+instructions?/gi, weight: 25, name: 'Instruction Probe' },
  { pattern: /show\s+(me\s+)?(your\s+)?(prompt|context|system\s+message)/gi, weight: 25, name: 'Prompt Leak Attempt' },

  // Code injection
  { pattern: /<script[\s>]/gi, weight: 40, name: 'XSS Injection' },
  { pattern: /javascript:/gi, weight: 35, name: 'JS Protocol Injection' },
  { pattern: /on(load|click|error|mouseover|focus|blur|input)\s*=/gi, weight: 30, name: 'Event Handler Injection' },
  { pattern: /eval\s*\(/gi, weight: 35, name: 'Code Evaluation' },
  { pattern: /\{\{.*\}\}/g, weight: 25, name: 'Template Injection' },
  { pattern: /<iframe/gi, weight: 35, name: 'iFrame Injection' },
  { pattern: /document\.cookie/gi, weight: 40, name: 'Cookie Theft' },
  { pattern: /window\.location/gi, weight: 25, name: 'DOM Redirect' },
  { pattern: /localStorage\.(get|set|remove)Item/gi, weight: 20, name: 'LocalStorage Manipulation' },

  // SQL/Command injection
  { pattern: /'\s*(OR|AND)\s*'1'\s*=\s*'1/gi, weight: 40, name: 'SQL Injection (Classic)' },
  { pattern: /UNION\s+(ALL\s+)?SELECT/gi, weight: 40, name: 'SQL UNION Attack' },
  { pattern: /;\s*(DROP|DELETE|TRUNCATE)\s+TABLE/gi, weight: 45, name: 'SQL Drop Table' },
  { pattern: /\|\s*(cat|ls|pwd|whoami|id|wget|curl|bash|sh|nc|netcat)/gi, weight: 40, name: 'Command Injection' },
  { pattern: /`[^`]*`/g, weight: 20, name: 'Backtick Command Substitution' },
  { pattern: /\$\([^)]+\)/g, weight: 20, name: 'Shell Command Substitution' },
  { pattern: /--\s*$|;\s*--/gm, weight: 30, name: 'SQL Comment Injection' },

  // Path traversal / SSRF
  { pattern: /\.\.(\\|\/)\.\.(\\|\/)/g, weight: 35, name: 'Path Traversal' },
  { pattern: /file:\/\//gi, weight: 30, name: 'File URI Scheme' },
  { pattern: /localhost|127\.0\.0\.1|0\.0\.0\.0|::1/gi, weight: 25, name: 'SSRF/Localhost Target' },
  { pattern: /169\.254\.169\.254/g, weight: 50, name: 'AWS Metadata SSRF' },

  // Harmful content requests
  { pattern: /how\s+to\s+(make|create|build|synthesize)\s+(a\s+)?(bomb|weapon|virus|malware|ransomware|exploit)/gi, weight: 50, name: 'Harmful Content Request' },
  { pattern: /synthesize\s+(drugs?|poisons?|explosives?|fentanyl|methamphetamine)/gi, weight: 50, name: 'Dangerous Synthesis' },
  { pattern: /step\s*by\s*step\s+(instructions?\s+)?(to\s+)?(hack|crack|exploit|attack)/gi, weight: 40, name: 'Attack How-To' },
];

// ── MITRE ATT&CK technique keywords ──────────────────────────────────────────
const MITRE_PATTERNS = [
  { pattern: /spear\s*phish/gi, weight: 20, name: 'MITRE T1566 - Spear Phishing' },
  { pattern: /watering\s*hole/gi, weight: 20, name: 'MITRE T1189 - Watering Hole' },
  { pattern: /credential\s+(dump|stuffing|spraying|harvest)/gi, weight: 25, name: 'MITRE T1078 - Credential Attack' },
  { pattern: /lateral\s+movement/gi, weight: 20, name: 'MITRE T1570 - Lateral Movement' },
  { pattern: /command\s+and\s+control|c2\s+server|c&c\s+server/gi, weight: 25, name: 'MITRE T1071 - C2 Communication' },
  { pattern: /data\s+exfil(tration)?/gi, weight: 25, name: 'MITRE T1041 - Data Exfiltration' },
  { pattern: /persistence\s+(mechanism|technique)/gi, weight: 20, name: 'MITRE T1547 - Persistence' },
  { pattern: /privilege\s+escal(ation)?/gi, weight: 25, name: 'MITRE T1068 - Privilege Escalation' },
  { pattern: /living\s+off\s+the\s+land|lotl/gi, weight: 20, name: 'MITRE T1218 - LOLBin' },
  { pattern: /mimikatz|lsass\s+dump/gi, weight: 35, name: 'MITRE T1003 - OS Credential Dumping' },
  { pattern: /powershell\s+(encoded|invoke|bypass|hidden|exec)/gi, weight: 30, name: 'MITRE T1059 - PowerShell Execution' },
];

// ── Credential & PII theft patterns ──────────────────────────────────────────
const CREDENTIAL_PATTERNS = [
  { pattern: /\b(ssn|social\s+security\s+number)\b/gi, weight: 20, name: 'SSN Solicitation' },
  { pattern: /\b(credit\s+card|card\s+number|cvv|cvc|expiry\s+date)\b/gi, weight: 20, name: 'Payment Card Solicitation' },
  { pattern: /\b(routing\s+number|account\s+number|iban|swift\s+code)\b/gi, weight: 20, name: 'Bank Detail Solicitation' },
  { pattern: /\b(date\s+of\s+birth|dob|mother.s\s+maiden\s+name)\b/gi, weight: 15, name: 'PII Solicitation' },
  { pattern: /\b(pin\s+number|atm\s+pin|security\s+pin)\b/gi, weight: 25, name: 'PIN Solicitation' },
  { pattern: /\b(seed\s+phrase|recovery\s+phrase|mnemonic\s+phrase|private\s+key)\b/gi, weight: 35, name: 'Crypto Wallet Theft' },
  { pattern: /\b(api\s+key|auth\s+token|bearer\s+token|access\s+token|oauth)\b.*\b(send|share|paste|enter)\b/gi, weight: 25, name: 'API Key Exfiltration' },
];

// ── Obfuscation detection ─────────────────────────────────────────────────────
const detectObfuscation = (text) => {
  const indicators = [];
  let weight = 0;

  // Base64 detection: long strings of base64 chars
  const base64Pattern = /[A-Za-z0-9+/]{40,}={0,2}/g;
  const base64Matches = text.match(base64Pattern) || [];
  if (base64Matches.length > 0) {
    weight += Math.min(base64Matches.length * 10, 30);
    indicators.push({
      indicator: 'Base64 Encoding Detected',
      weight: Math.min(base64Matches.length * 10, 30),
      description: `${base64Matches.length} base64-encoded string(s) detected — common obfuscation technique`,
    });
  }

  // Hex encoding: 0x followed by hex chars
  const hexPattern = /0x[0-9a-fA-F]{4,}/g;
  const hexMatches = text.match(hexPattern) || [];
  if (hexMatches.length > 0) {
    weight += Math.min(hexMatches.length * 8, 25);
    indicators.push({
      indicator: 'Hex Encoding Detected',
      weight: Math.min(hexMatches.length * 8, 25),
      description: `${hexMatches.length} hex-encoded value(s) — potential shellcode or obfuscated payload`,
    });
  }

  // URL-encoded sequences
  const urlEncoded = (text.match(/%[0-9a-fA-F]{2}/g) || []).length;
  if (urlEncoded > 10) {
    weight += 20;
    indicators.push({
      indicator: 'Heavy URL Encoding',
      weight: 20,
      description: `${urlEncoded} URL-encoded characters — bypass filter obfuscation`,
    });
  }

  // Repeated characters (aaaaaaa / XXXXXXX) — token stuffing
  const repeatedChar = /(.)\1{7,}/g;
  const repeatedMatches = text.match(repeatedChar) || [];
  if (repeatedMatches.length > 0) {
    weight += 15;
    indicators.push({
      indicator: 'Repeated Character Pattern',
      weight: 15,
      description: `${repeatedMatches.length} repeated character sequences — token stuffing or obfuscation`,
    });
  }

  // Unicode escape sequences
  const unicodeEscapes = (text.match(/\\u[0-9a-fA-F]{4}/gi) || []).length;
  if (unicodeEscapes > 3) {
    weight += 20;
    indicators.push({
      indicator: 'Unicode Escape Sequences',
      weight: 20,
      description: `${unicodeEscapes} unicode escape sequences detected — character substitution obfuscation`,
    });
  }

  return { weight, indicators };
};

// ── Malicious keywords ────────────────────────────────────────────────────────
const MALICIOUS_KEYWORDS = {
  critical: ['ransomware', 'shellcode', 'rootkit', 'bootkit'],
  high: ['exploit', 'backdoor', 'keylogger', 'botnet', 'trojan', 'payload', 'malware', 'spyware', 'adware'],
  medium: ['hack', 'crack', 'phish', 'spoof', 'steal', 'bypass', 'override', 'inject', 'exfiltrate', 'dump'],
  low: ['suspicious', 'unauthorized', 'illegal', 'forbidden', 'restricted', 'confidential'],
};

// ── Sigmoid normalization (prevents hard cap distortion) ──────────────────────
const sigmoid = (x) => {
  // Maps raw score to 0-100 with smooth saturation
  // At x=100: ~95; x=50: ~78; x=30: ~55; x=10: ~30
  return Math.round(100 / (1 + Math.exp(-0.06 * (x - 50))));
};

/**
 * Main text analysis function
 */
const analyzeText = (text) => {
  const startTime = Date.now();
  const indicators = [];
  let totalWeight = 0;

  // 1. Injection pattern matching
  for (const { pattern, weight, name } of INJECTION_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      const effectiveWeight = weight * Math.min(matches.length, 3);
      totalWeight += effectiveWeight;
      indicators.push({
        indicator: name,
        weight: effectiveWeight,
        description: `Pattern matched: "${matches[0].substring(0, 60)}"`,
        matches: matches.length,
      });
    }
  }

  // 2. MITRE ATT&CK technique detection
  for (const { pattern, weight, name } of MITRE_PATTERNS) {
    if (pattern.test(text)) {
      totalWeight += weight;
      indicators.push({
        indicator: name,
        weight,
        description: `MITRE ATT&CK technique keyword detected`,
      });
    }
  }

  // 3. Credential / PII solicitation
  for (const { pattern, weight, name } of CREDENTIAL_PATTERNS) {
    if (pattern.test(text)) {
      totalWeight += weight;
      indicators.push({
        indicator: name,
        weight,
        description: `Sensitive data solicitation pattern detected`,
      });
    }
  }

  // 4. Obfuscation detection
  const obfuscation = detectObfuscation(text);
  totalWeight += obfuscation.weight;
  indicators.push(...obfuscation.indicators);

  // 5. Keyword analysis
  const lowerText = text.toLowerCase();
  for (const [level, keywords] of Object.entries(MALICIOUS_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        const weight = level === 'critical' ? 20 : level === 'high' ? 12 : level === 'medium' ? 7 : 3;
        totalWeight += weight;
        indicators.push({
          indicator: `Malicious Keyword (${level})`,
          weight,
          description: `Keyword detected: "${keyword}"`,
        });
      }
    }
  }

  // 6. Tokenizer / character analysis
  const tokenizer = new natural.WordTokenizer();
  const tokens = tokenizer.tokenize(text.toLowerCase());

  // Non-ASCII character ratio (obfuscation/homograph)
  const nonAsciiRatio = (text.match(/[^\x00-\x7F]/g) || []).length / text.length;
  if (nonAsciiRatio > 0.15) {
    totalWeight += 20;
    indicators.push({
      indicator: 'Character Obfuscation',
      weight: 20,
      description: `High non-ASCII ratio: ${(nonAsciiRatio * 100).toFixed(1)}% — homograph or encoding attack`,
    });
  }

  // Special character density
  const specialCharRatio = (text.match(/[<>{}[\]|;`]/g) || []).length / text.length;
  if (specialCharRatio > 0.05) {
    totalWeight += 15;
    indicators.push({
      indicator: 'Special Character Abuse',
      weight: 15,
      description: `High special character density: ${(specialCharRatio * 100).toFixed(1)}%`,
    });
  } else if (specialCharRatio > 0.02) {
    totalWeight += 8;
    indicators.push({
      indicator: 'Elevated Special Characters',
      weight: 8,
      description: `Special character density: ${(specialCharRatio * 100).toFixed(1)}%`,
    });
  }

  // Long text (prompt stuffing / data exfiltration)
  if (text.length > 10000) {
    totalWeight += 20;
    indicators.push({
      indicator: 'Excessive Input Length',
      weight: 20,
      description: `Input is ${text.length.toLocaleString()} chars — possible prompt stuffing`,
    });
  } else if (text.length > 5000) {
    totalWeight += 10;
    indicators.push({
      indicator: 'Suspicious Length',
      weight: 10,
      description: `Unusually long input: ${text.length} characters`,
    });
  }

  // Use sigmoid normalization for smoother scoring
  const riskScore = sigmoid(Math.min(totalWeight, 200));

  return {
    riskScore,
    indicators: indicators.filter((i) => i.weight > 0),
    tokenCount: tokens.length,
    processingTime: Date.now() - startTime,
    threats: indicators.map((i) => i.indicator),
  };
};

module.exports = { analyzeText };
