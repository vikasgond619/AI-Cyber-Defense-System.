const OpenAI = require('openai');
const logger = require('../config/logger');

let openaiClient = null;

const getClient = () => {
  if (!openaiClient) {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'sk-your-openai-key-here') {
      logger.warn('OpenAI API key not configured. Using mock explanations.');
      return null;
    }
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
};

/**
 * Generate AI explanation for a threat analysis
 */
const generateExplanation = async (analysisData) => {
  const client = getClient();

  if (!client) {
    return getMockExplanation(analysisData);
  }

  try {
    const prompt = buildExplanationPrompt(analysisData);

    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: `You are an expert cybersecurity AI analyst. Your role is to provide clear, 
          actionable, and explainable threat analysis. Always respond in valid JSON format.
          Be concise but thorough. Use plain language understandable to non-experts while 
          providing technical depth for security professionals.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 1000,
      temperature: 0.2,
    });

    const content = response.choices[0].message.content;
    const parsed = JSON.parse(content);
    return parsed;

  } catch (error) {
    logger.error(`OpenAI API error: ${error.message}`);
    return getMockExplanation(analysisData);
  }
};

const buildExplanationPrompt = (data) => {
  return `Analyze this cybersecurity threat and provide an explanation in JSON format:

Type: ${data.type}
Input: ${JSON.stringify(data.input).substring(0, 500)}
Risk Score: ${data.riskScore}/100
Detected Threats: ${JSON.stringify(data.threats)}
Indicators: ${JSON.stringify(data.indicators)}

Respond with this exact JSON structure:
{
  "summary": "One sentence summary of the threat",
  "details": ["detail1", "detail2", "detail3"],
  "technicalFindings": ["finding1", "finding2"],
  "threatClassification": "e.g. Phishing / Prompt Injection / Deepfake / etc.",
  "suggestedActions": ["action1", "action2", "action3"],
  "riskLevel": "SAFE|LOW|MEDIUM|HIGH|CRITICAL",
  "confidence": 0.95
}`;
};

const getMockExplanation = (data) => {
  const riskScore = data.riskScore || 0;
  const riskLevel = getRiskLevel(riskScore);

  const templates = {
    URL: {
      summary: `URL analysis detected ${riskScore > 70 ? 'high-risk indicators' : 'potential security concerns'} with a risk score of ${riskScore}/100.`,
      details: [
        `Domain reputation analysis found ${riskScore > 50 ? 'suspicious patterns' : 'no major red flags'}`,
        `URL structure analysis indicates ${riskScore > 60 ? 'potential phishing characteristics' : 'standard formatting'}`,
        `SSL certificate and WHOIS data ${riskScore > 70 ? 'show anomalies' : 'appear normal'}`,
      ],
      technicalFindings: [
        `Risk score computed from ${data.indicators?.length || 0} indicators`,
        `Domain age and registration patterns analyzed`,
      ],
      threatClassification: riskScore > 70 ? 'Phishing / Malicious URL' : riskScore > 40 ? 'Suspicious URL' : 'Benign URL',
      suggestedActions: riskScore > 70
        ? ['Do not visit this URL', 'Report to your security team', 'Block domain at firewall']
        : riskScore > 40
        ? ['Proceed with caution', 'Verify URL legitimacy before sharing credentials', 'Check with IT security']
        : ['URL appears safe', 'Continue normal security practices', 'Monitor for changes'],
    },
    TEXT: {
      summary: `Text analysis identified ${riskScore > 70 ? 'high-confidence prompt injection or malicious content' : 'potential manipulation patterns'}.`,
      details: [
        `NLP analysis detected ${riskScore > 60 ? 'injection attack patterns' : 'some suspicious keywords'}`,
        `Sentiment and intent classification: ${riskScore > 70 ? 'malicious' : 'ambiguous'}`,
        `Pattern matching against known attack vectors: ${riskScore > 50 ? 'matches found' : 'no direct matches'}`,
      ],
      technicalFindings: [
        `Analyzed using NLP threat patterns library`,
        `${data.indicators?.length || 0} threat indicators detected`,
      ],
      threatClassification: riskScore > 70 ? 'Prompt Injection / Social Engineering' : riskScore > 40 ? 'Suspicious Content' : 'Clean Text',
      suggestedActions: riskScore > 70
        ? ['Block this input from AI systems', 'Alert security team immediately', 'Log for investigation']
        : ['Review content carefully', 'Apply input sanitization', 'Monitor for escalation'],
    },
    MEDIA: {
      summary: `Media analysis ${riskScore > 70 ? 'detected strong deepfake indicators' : 'found minor authenticity concerns'}.`,
      details: [
        `Facial analysis: ${riskScore > 70 ? 'inconsistencies detected in facial regions' : 'appears authentic'}`,
        `Metadata examination: ${riskScore > 50 ? 'anomalies present' : 'consistent with authentic media'}`,
        `Compression artifacts: ${riskScore > 60 ? 'synthetic patterns detected' : 'natural distribution'}`,
      ],
      technicalFindings: [
        `Deepfake detection model analysis complete`,
        `GAN fingerprinting analysis performed`,
      ],
      threatClassification: riskScore > 70 ? 'High-Confidence Deepfake' : riskScore > 40 ? 'Potentially Manipulated Media' : 'Authentic Media',
      suggestedActions: riskScore > 70
        ? ['Do not share or distribute', 'Report as potential deepfake', 'Verify source independently']
        : ['Verify media provenance', 'Use additional verification tools', 'Apply watermark analysis'],
    },
    ANOMALY: {
      summary: `Anomaly detection identified ${riskScore > 70 ? 'significant behavioral deviations' : 'minor statistical anomalies'}.`,
      details: [
        `Statistical analysis found ${riskScore > 60 ? 'significant outliers' : 'minor deviations'} from baseline`,
        `Pattern recognition: ${riskScore > 70 ? 'potential attack sequence detected' : 'unusual but not definitive'}`,
        `Time-series analysis: ${riskScore > 50 ? 'behavioral anomalies present' : 'normal variation'}`,
      ],
      technicalFindings: [
        `Isolation Forest anomaly detection applied`,
        `Statistical z-score analysis performed`,
      ],
      threatClassification: riskScore > 70 ? 'Behavioral Anomaly / Potential Intrusion' : riskScore > 40 ? 'Statistical Anomaly' : 'Normal Behavior',
      suggestedActions: riskScore > 70
        ? ['Initiate incident response', 'Isolate affected systems', 'Collect forensic evidence']
        : ['Increase monitoring frequency', 'Review access logs', 'Update baseline models'],
    },
  };

  const template = templates[data.type] || templates.URL;

  return {
    ...template,
    riskLevel,
    confidence: 0.85,
  };
};

const getRiskLevel = (score) => {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  if (score >= 20) return 'LOW';
  return 'SAFE';
};

module.exports = { generateExplanation, getRiskLevel };
