/**
 * scoringService.js — Enhanced combined weighted risk scoring system
 *
 * Weights (URL analysis with API data):
 *   API results (VT + GSB)   → 50%  (most authoritative)
 *   Heuristic patterns       → 30%
 *   ML model prediction      → 20%
 *
 * Weights (URL with no API / TEXT analysis):
 *   Heuristic/pattern        → 65%
 *   ML model prediction      → 35%
 *
 * Risk Thresholds:
 *   0–19   → SAFE
 *   20–44  → LOW / Suspicious
 *   45–69  → MEDIUM / Potentially Malicious
 *   70–89  → HIGH
 *   90–100 → CRITICAL
 */

const WEIGHTS = {
  api: 0.50,       // VirusTotal + Google Safe Browsing
  heuristic: 0.30, // URL pattern analysis
  ml: 0.20,        // ML model
};

// ── Fake/phishing domain patterns ─────────────────────────────────────────────
const FAKE_DOMAIN_PATTERNS = [
  { regex: /secure[-.]login/i,         score: 45, reason: 'Domain contains "secure-login" — classic phishing pattern' },
  { regex: /verify[-.]account/i,       score: 45, reason: 'Domain contains "verify-account" — credential harvesting pattern' },
  { regex: /account[-.]update/i,       score: 40, reason: 'Domain contains "account-update" — phishing pattern' },
  { regex: /confirm[-.]identity/i,     score: 40, reason: 'Domain contains "confirm-identity" — social engineering pattern' },
  { regex: /paypal[-.]secure/i,        score: 55, reason: 'Brand impersonation: PayPal + secure keyword' },
  { regex: /amazon[-.]verify/i,        score: 55, reason: 'Brand impersonation: Amazon + verify keyword' },
  { regex: /apple[-.]id[-.]login/i,    score: 55, reason: 'Brand impersonation: Apple ID login pattern' },
  { regex: /microsoft[-.]support/i,    score: 50, reason: 'Brand impersonation: Microsoft support scam pattern' },
  { regex: /bank[-.]secure/i,          score: 50, reason: 'Banking phishing pattern detected' },
  { regex: /signin[-.]verify/i,        score: 45, reason: 'Sign-in verification phishing pattern' },
  { regex: /wallet[-.]connect/i,       score: 50, reason: 'Crypto wallet phishing pattern' },
  { regex: /account[-.]recovery/i,     score: 40, reason: 'Account recovery phishing pattern' },
  { regex: /security[-.]alert/i,       score: 40, reason: 'Security alert spoofing pattern' },
  { regex: /support[-.]center/i,       score: 35, reason: 'Tech support scam domain pattern' },
  { regex: /help[-.]desk/i,            score: 35, reason: 'Help desk impersonation pattern' },
  { regex: /reset[-.]password/i,       score: 45, reason: 'Password reset phishing pattern' },
  { regex: /\biru\b|\btaxrefund\b/i,   score: 45, reason: 'IRS/tax refund scam domain pattern' },
];

// ── Suspicious keywords ────────────────────────────────────────────────────────
const SUSPICIOUS_KEYWORDS = [
  { word: 'password',          score: 18, reason: 'Contains "password" — credential harvesting indicator' },
  { word: 'verify',            score: 15, reason: 'Contains "verify" — common phishing trigger word' },
  { word: 'urgent',            score: 22, reason: 'Contains "urgent" — social engineering pressure tactic' },
  { word: 'suspended',         score: 26, reason: 'Contains "suspended" — account scare tactic' },
  { word: 'click here',        score: 18, reason: 'Contains "click here" — phishing call-to-action' },
  { word: 'winner',            score: 28, reason: 'Contains "winner" — lottery/prize scam indicator' },
  { word: 'bitcoin',           score: 20, reason: 'Contains "bitcoin" — crypto scam indicator' },
  { word: 'congratulations',   score: 22, reason: 'Contains "congratulations" — prize scam pattern' },
  { word: 'limited time',      score: 18, reason: 'Contains "limited time" — urgency manipulation' },
  { word: 'act now',           score: 22, reason: 'Contains "act now" — pressure tactic' },
  { word: 'expire',            score: 18, reason: 'Contains "expire" — account threat tactic' },
  { word: 'your account',      score: 15, reason: 'Contains "your account" — personalization phishing tactic' },
  { word: 'unusual activity',  score: 25, reason: 'Contains "unusual activity" — fear-based phishing' },
  { word: 'confirm now',       score: 22, reason: 'Contains "confirm now" — urgency phishing' },
  { word: 'security alert',    score: 22, reason: 'Contains "security alert" — alarm-based phishing' },
  { word: 'account suspended', score: 30, reason: 'Contains "account suspended" — high-pressure phishing' },
  { word: 'action required',   score: 25, reason: 'Contains "action required" — urgency tactic' },
  { word: 'verify your email', score: 28, reason: 'Contains "verify your email" — credential phishing' },
  { word: 'sign in',           score: 12, reason: 'Contains "sign in" — login page phishing indicator' },
  { word: 'free gift',         score: 25, reason: 'Contains "free gift" — gift scam pattern' },
  { word: 'you have been selected', score: 28, reason: 'Contains "you have been selected" — lottery scam' },
  { word: 'claim your',        score: 25, reason: 'Contains "claim your" — prize scam pattern' },
  { word: 'ssn',               score: 20, reason: 'Contains "ssn" — social security number solicitation' },
  { word: 'tax refund',        score: 22, reason: 'Contains "tax refund" — IRS scam pattern' },
];

// ── Shannon entropy (DGA/random domain detection) ─────────────────────────────
const calculateEntropy = (str) => {
  const freq = {};
  for (const c of str) freq[c] = (freq[c] || 0) + 1;
  const len = str.length;
  return -Object.values(freq).reduce((s, f) => {
    const p = f / len;
    return s + p * Math.log2(p);
  }, 0);
};

// ── Domain analysis ────────────────────────────────────────────────────────────
const analyzeDomain = (input) => {
  let score = 0;
  const reasons = [];

  let domain = input;
  try {
    const url = input.startsWith('http') ? input : `https://${input}`;
    domain = new URL(url).hostname.toLowerCase();
  } catch {
    domain = input.toLowerCase();
  }

  // Fake domain patterns
  for (const { regex, score: s, reason } of FAKE_DOMAIN_PATTERNS) {
    if (regex.test(domain)) {
      score += s;
      reasons.push(reason);
      break; // Only apply the strongest matching pattern
    }
  }

  // Hyphen abuse
  const hyphens = (domain.match(/-/g) || []).length;
  if (hyphens >= 4) {
    score += 28;
    reasons.push(`Domain has ${hyphens} hyphens — phishing domains chain keywords with hyphens`);
  } else if (hyphens >= 2) {
    score += 14;
    reasons.push(`Domain has ${hyphens} hyphens — slightly suspicious`);
  }

  // Domain length
  const domainWithoutTld = domain.split('.').slice(0, -1).join('.');
  if (domainWithoutTld.length > 40) {
    score += 22;
    reasons.push(`Domain is ${domainWithoutTld.length} chars — unusually long`);
  } else if (domainWithoutTld.length > 25) {
    score += 12;
    reasons.push(`Domain is ${domainWithoutTld.length} chars — longer than typical`);
  }

  // Typosquatting (numbers replacing letters)
  if (/[a-z][0-9][a-z]/i.test(domain)) {
    score += 28;
    reasons.push('Domain mixes letters and numbers — possible typosquatting (e.g., paypa1.com)');
  }

  // Excessive subdomains
  const parts = domain.split('.');
  if (parts.length > 5) {
    score += 22;
    reasons.push(`${parts.length - 2} subdomain levels — phishers embed brand names as subdomains`);
  }

  // DGA detection via entropy
  const domainPart = parts[0] || '';
  const domainEntropy = calculateEntropy(domainPart);
  if (domainEntropy > 4.0 && domainPart.length > 8) {
    score += 25;
    reasons.push(`High domain entropy (${domainEntropy.toFixed(2)}) — possible DGA (Domain Generation Algorithm) domain`);
  } else if (domainEntropy > 3.5 && domainPart.length > 8) {
    score += 12;
    reasons.push(`Elevated domain entropy (${domainEntropy.toFixed(2)}) — slightly randomized domain`);
  }

  return { score: Math.min(score, 100), reasons };
};

// ── Keyword scoring ────────────────────────────────────────────────────────────
const analyzeKeywords = (text) => {
  const lower = text.toLowerCase();
  let score = 0;
  const reasons = [];

  for (const { word, score: s, reason } of SUSPICIOUS_KEYWORDS) {
    if (lower.includes(word)) {
      score += s;
      reasons.push(reason);
    }
  }

  return { score: Math.min(score, 100), reasons };
};

/**
 * Main combined scoring function
 *
 * Inputs (URL analysis):
 *   heuristicScore, heuristicReasons, mlScore, mlPrediction, mlTopFeatures,
 *   apiScore, apiReasons, hasApiData, input
 *
 * Inputs (TEXT analysis):
 *   patternScore, patternReasons, mlScore, mlPrediction, mlTopFeatures, input
 */
const computeRiskScore = ({
  heuristicScore = 0,
  heuristicReasons = [],
  patternScore = 0,       // For TEXT analysis (from nlpService)
  patternReasons = [],
  mlScore = 0,
  mlPrediction = 'safe',
  mlTopFeatures = [],
  apiScore = 0,
  apiReasons = [],
  hasApiData = false,
  input = '',
} = {}) => {
  const reasons = [];

  // Domain + keyword analysis (always run on input string)
  const domainAnalysis = analyzeDomain(input);
  const keywordAnalysis = analyzeKeywords(input);

  // ── URL scoring ───────────────────────────────────────────────────────────
  // Combine URL heuristic score with domain/keyword analysis
  const combinedHeuristic = Math.min(
    Math.round((heuristicScore * 0.55) + (domainAnalysis.score * 0.30) + (keywordAnalysis.score * 0.15)),
    100
  );

  // ── TEXT scoring (no URL heuristics, rely on pattern + ML) ───────────────
  // patternScore already comes in normalized from nlpService
  const combinedPattern = Math.min(
    Math.round((patternScore * 0.65) + (keywordAnalysis.score * 0.20) + (mlScore * 0.15)),
    100
  );

  // Determine which scoring path to use
  const isTextAnalysis = heuristicScore === 0 && patternScore > 0;

  let finalScore;

  if (isTextAnalysis) {
    // TEXT: pattern + ML, no API
    finalScore = Math.round(combinedPattern * 0.65 + mlScore * 0.35);
  } else if (hasApiData && apiScore > 0) {
    // URL with API flagging something — APIs dominate
    finalScore = Math.round(
      apiScore * WEIGHTS.api +
      combinedHeuristic * WEIGHTS.heuristic +
      mlScore * WEIGHTS.ml
    );
  } else if (hasApiData && apiScore === 0) {
    // URL with APIs saying clean — heuristics still matter but cap risk
    finalScore = Math.round(combinedHeuristic * 0.65 + mlScore * 0.35);
    // Only cap if heuristic score is also low (not when heuristic flags something real)
    if (combinedHeuristic < 35) {
      finalScore = Math.min(finalScore, 40);
    }
  } else {
    // URL with no API — rely on heuristics + ML
    finalScore = Math.round(combinedHeuristic * 0.70 + mlScore * 0.30);
  }

  finalScore = Math.min(finalScore, 100);

  // ── Minimum floor: if heuristics flagged something real, don't let
  // weighted blending pull the final score into the SAFE zone.
  if (combinedHeuristic >= 25 && finalScore < 20) {
    finalScore = 20;
  }
  if (combinedHeuristic >= 35 && finalScore < 30) {
    finalScore = 30;
  }

  // ── Build explanatory reasons ─────────────────────────────────────────────
  if (apiReasons.length > 0) reasons.push(...apiReasons);
  if (mlScore > 45) {
    reasons.push(`ML model predicts "${mlPrediction}" with ${Math.round(mlScore)}% confidence`);
  }
  if (mlTopFeatures.length > 0) {
    reasons.push(`ML flagged features: ${mlTopFeatures.slice(0, 4).join(', ')}`);
  }
  reasons.push(...patternReasons.slice(0, 3));
  reasons.push(...keywordAnalysis.reasons.slice(0, 3));
  reasons.push(...domainAnalysis.reasons.slice(0, 3));
  reasons.push(...heuristicReasons.slice(0, 4));

  // ── Risk level classification ─────────────────────────────────────────────
  let threatType;
  if (finalScore >= 70)      threatType = 'Critical';
  else if (finalScore >= 45) threatType = 'Malicious';
  else if (finalScore >= 15) threatType = 'Suspicious';
  else                       threatType = 'Safe';

  // ── MITRE ATT&CK Framework Mapping ──────────────────────────────────────
  const mitreAttack = mapMitreAttack(reasons, finalScore);

  return {
    riskScore: finalScore,
    threatType,
    mitreAttack,
    reasons: [...new Set(reasons.filter(Boolean))].slice(0, 10),
    breakdown: {
      api:       { score: apiScore,          weight: hasApiData ? '50%' : 'N/A', contribution: hasApiData ? Math.round(apiScore * WEIGHTS.api) : 0 },
      heuristic: { score: isTextAnalysis ? patternScore : combinedHeuristic, weight: isTextAnalysis ? '65%' : '30%', contribution: isTextAnalysis ? Math.round(combinedPattern * 0.65) : Math.round(combinedHeuristic * WEIGHTS.heuristic) },
      ml:        { score: mlScore,           weight: isTextAnalysis ? '35%' : '20%', contribution: Math.round(mlScore * (isTextAnalysis ? 0.35 : WEIGHTS.ml)) },
    },
  };
};

/**
 * Map detected indicators to standard MITRE ATT&CK framework techniques
 */
function mapMitreAttack(reasons = [], riskScore = 0) {
  const tactics = [];
  const reasonText = reasons.join(' ').toLowerCase();

  if (riskScore >= 15) {
    tactics.push({ id: 'T1566.002', name: 'Spearphishing Link', tactic: 'Initial Access' });
  }
  if (reasonText.includes('brand') || reasonText.includes('typosquat') || reasonText.includes('impersonation')) {
    tactics.push({ id: 'T1036', name: 'Masquerading', tactic: 'Defense Evasion' });
  }
  if (reasonText.includes('entropy') || reasonText.includes('dga') || reasonText.includes('hyphen')) {
    tactics.push({ id: 'T1583.001', name: 'Acquire Infrastructure: Domains', tactic: 'Resource Development' });
  }
  if (reasonText.includes('tld') || reasonText.includes('suspicious')) {
    tactics.push({ id: 'T1036.007', name: 'Double Extension / Deceptive TLD', tactic: 'Defense Evasion' });
  }
  if (reasonText.includes('prompt') || reasonText.includes('injection')) {
    tactics.push({ id: 'T1059', name: 'Command & Scripting Interpreter', tactic: 'Execution' });
  }

  // Deduplicate by ID
  const unique = [];
  const seen = new Set();
  for (const t of tactics) {
    if (!seen.has(t.id)) {
      seen.add(t.id);
      unique.push(t);
    }
  }
  return unique;
}

module.exports = { computeRiskScore, analyzeDomain, analyzeKeywords, mapMitreAttack };
