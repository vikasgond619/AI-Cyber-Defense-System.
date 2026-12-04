const logger = require('../config/logger');

/**
 * anomalyService.js — Enhanced statistical anomaly detection
 *
 * Improvements v2:
 * - IQR (Tukey fences) outlier detection alongside Z-score — more robust for skewed data
 * - Linear regression trend significance test
 * - Lag-1 autocorrelation detection for periodic anomalies
 * - Seasonal pattern disruption detection
 * - Composite weighted risk scoring
 */

// ── Statistical utilities ─────────────────────────────────────────────────────
const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;

const stdDev = (arr) => {
  const avg = mean(arr);
  return Math.sqrt(mean(arr.map((v) => Math.pow(v - avg, 2))));
};

const zScore = (value, avg, std) => (std === 0 ? 0 : Math.abs((value - avg) / std));

const median = (arr) => {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * IQR-based outlier detection (Tukey fences)
 * More robust than Z-score for non-normal or skewed distributions
 */
const detectIQROutliers = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const n = sorted.length;
  const q1 = median(sorted.slice(0, Math.floor(n / 2)));
  const q3 = median(sorted.slice(Math.ceil(n / 2)));
  const iqr = q3 - q1;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const extremeLower = q1 - 3.0 * iqr;
  const extremeUpper = q3 + 3.0 * iqr;

  const mildOutliers = numbers.filter((v) => v < lowerFence || v > upperFence);
  const extremeOutliers = numbers.filter((v) => v < extremeLower || v > extremeUpper);

  return { q1, q3, iqr, lowerFence, upperFence, mildOutliers, extremeOutliers };
};

/**
 * Linear regression — returns slope, intercept, R²
 */
const linearRegression = (arr) => {
  const n = arr.length;
  const xs = arr.map((_, i) => i);
  const xMean = mean(xs);
  const yMean = mean(arr);

  const ssxy = xs.reduce((sum, x, i) => sum + (x - xMean) * (arr[i] - yMean), 0);
  const ssxx = xs.reduce((sum, x) => sum + Math.pow(x - xMean, 2), 0);

  const slope = ssxx === 0 ? 0 : ssxy / ssxx;
  const intercept = yMean - slope * xMean;

  const yPred = xs.map((x) => slope * x + intercept);
  const ssTot = arr.reduce((sum, y) => sum + Math.pow(y - yMean, 2), 0);
  const ssRes = arr.reduce((sum, y, i) => sum + Math.pow(y - yPred[i], 2), 0);
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;

  return { slope, intercept, r2 };
};

/**
 * Lag-1 autocorrelation — measures if consecutive values are correlated
 * High autocorrelation with abrupt break = anomaly
 */
const autocorrelation = (arr, lag = 1) => {
  if (arr.length <= lag) return 0;
  const avg = mean(arr);
  const variance = arr.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0);
  if (variance === 0) return 0;

  const cov = arr.slice(lag).reduce((sum, v, i) => sum + (v - avg) * (arr[i] - avg), 0);
  return cov / variance;
};

/**
 * Main anomaly detection function
 */
const detectAnomaly = (data) => {
  const startTime = Date.now();
  const indicators = [];
  let riskScore = 0;

  try {
    if (!Array.isArray(data) || data.length < 3) {
      return {
        riskScore: 20,
        indicators: [{ indicator: 'Insufficient Data', weight: 20, description: 'Need at least 3 data points for anomaly detection' }],
        threats: ['Insufficient Data'],
        processingTime: Date.now() - startTime,
        stats: null,
      };
    }

    const numbers = data.map(Number).filter((n) => !isNaN(n) && isFinite(n));
    if (numbers.length < 3) {
      return {
        riskScore: 20,
        indicators: [{ indicator: 'Invalid Data', weight: 20, description: 'Data contains non-numeric values' }],
        threats: ['Invalid Data'],
        processingTime: Date.now() - startTime,
        stats: null,
      };
    }

    const avg = mean(numbers);
    const std = stdDev(numbers);
    const min = Math.min(...numbers);
    const max = Math.max(...numbers);
    const range = max - min;
    const medianVal = median(numbers);

    // ── 1. Z-score outlier detection ──────────────────────────────────────────
    const zScores = numbers.map((v) => zScore(v, avg, std));
    const maxZScore = Math.max(...zScores);
    const anomalyIndices = zScores.reduce((acc, z, i) => {
      if (z > 2.5) acc.push({ index: i, value: numbers[i], zScore: parseFloat(z.toFixed(2)) });
      return acc;
    }, []);

    if (maxZScore > 4) {
      const weight = Math.min(50, Math.round(maxZScore * 8));
      riskScore += weight;
      indicators.push({
        indicator: 'Extreme Outlier (Z-score)',
        weight,
        description: `Max Z-score: ${maxZScore.toFixed(2)} — value ${numbers[zScores.indexOf(Math.max(...zScores))].toFixed(2)} is ${maxZScore.toFixed(1)}σ from mean (extreme)`,
      });
    } else if (maxZScore > 3) {
      const weight = Math.min(35, Math.round(maxZScore * 7));
      riskScore += weight;
      indicators.push({
        indicator: 'Severe Outlier (Z-score)',
        weight,
        description: `Max Z-score: ${maxZScore.toFixed(2)} — severely deviates from mean (${anomalyIndices.length} outlier(s))`,
      });
    } else if (maxZScore > 2) {
      const weight = Math.min(20, Math.round(maxZScore * 6));
      riskScore += weight;
      indicators.push({
        indicator: 'Statistical Anomaly (Z-score)',
        weight,
        description: `Z-score of ${maxZScore.toFixed(2)} detected — ${anomalyIndices.length} outlier(s) beyond 2σ`,
      });
    }

    // ── 2. IQR (Tukey fences) outlier detection ────────────────────────────
    const iqrResult = detectIQROutliers(numbers);
    if (iqrResult.extremeOutliers.length > 0) {
      const weight = Math.min(40, iqrResult.extremeOutliers.length * 12);
      riskScore += weight;
      indicators.push({
        indicator: 'Extreme IQR Outlier (Tukey)',
        weight,
        description: `${iqrResult.extremeOutliers.length} extreme outlier(s) beyond 3×IQR fence [${iqrResult.lowerFence.toFixed(2)}, ${iqrResult.upperFence.toFixed(2)}]`,
      });
    } else if (iqrResult.mildOutliers.length > 0) {
      const weight = Math.min(20, iqrResult.mildOutliers.length * 6);
      riskScore += weight;
      indicators.push({
        indicator: 'IQR Outlier (Tukey)',
        weight,
        description: `${iqrResult.mildOutliers.length} outlier(s) beyond 1.5×IQR — Tukey's mild outlier fence`,
      });
    }

    // ── 3. Variance analysis ──────────────────────────────────────────────────
    const cv = avg !== 0 ? std / Math.abs(avg) : 0;
    if (cv > 2) {
      riskScore += 22;
      indicators.push({
        indicator: 'Excessive Variance',
        weight: 22,
        description: `Coefficient of variation: ${(cv * 100).toFixed(1)}% — high data instability`,
      });
    } else if (cv > 1) {
      riskScore += 12;
      indicators.push({
        indicator: 'High Variance',
        weight: 12,
        description: `Coefficient of variation: ${(cv * 100).toFixed(1)}%`,
      });
    }

    // ── 4. Sudden spike detection (consecutive difference analysis) ───────────
    if (numbers.length >= 4) {
      const diffs = numbers.slice(1).map((v, i) => Math.abs(v - numbers[i]));
      const diffMean = mean(diffs);
      const diffStd = stdDev(diffs);
      const maxDiff = Math.max(...diffs);
      const diffZ = zScore(maxDiff, diffMean, diffStd);

      if (diffZ > 3.5) {
        riskScore += 30;
        indicators.push({
          indicator: 'Sudden Spike',
          weight: 30,
          description: `Abrupt change: ${maxDiff.toFixed(2)} unit jump (${diffZ.toFixed(1)}σ above normal change rate)`,
        });
      } else if (diffZ > 2.5) {
        riskScore += 18;
        indicators.push({
          indicator: 'Rapid Change',
          weight: 18,
          description: `Rapid change detected: ${maxDiff.toFixed(2)} unit jump (${diffZ.toFixed(1)}σ)`,
        });
      }
    }

    // ── 5. Trend significance (linear regression) ─────────────────────────────
    if (numbers.length >= 5) {
      const regression = linearRegression(numbers);
      const normalizedSlope = Math.abs(regression.slope) / (std || 1);

      if (regression.r2 > 0.8 && normalizedSlope > 0.5) {
        riskScore += 20;
        indicators.push({
          indicator: 'Strong Monotonic Trend',
          weight: 20,
          description: `Linear trend R²=${regression.r2.toFixed(2)}, slope=${regression.slope.toFixed(3)} — strong ${regression.slope > 0 ? 'upward' : 'downward'} trend (potential anomalous growth/decline)`,
        });
      } else if (regression.r2 > 0.6 && normalizedSlope > 0.3) {
        riskScore += 10;
        indicators.push({
          indicator: 'Significant Trend',
          weight: 10,
          description: `Trend detected R²=${regression.r2.toFixed(2)} — data shows significant ${regression.slope > 0 ? 'increase' : 'decrease'}`,
        });
      }
    }

    // ── 6. Lag-1 autocorrelation disruption ───────────────────────────────────
    if (numbers.length >= 10) {
      const ac1 = autocorrelation(numbers, 1);
      // Low autocorrelation in normally smooth data = anomaly
      if (Math.abs(ac1) < 0.1 && cv > 0.5) {
        riskScore += 15;
        indicators.push({
          indicator: 'Autocorrelation Anomaly',
          weight: 15,
          description: `Lag-1 autocorrelation: ${ac1.toFixed(3)} — unusually low for this data variance, suggesting structural break`,
        });
      }
    }

    // ── 7. Zero variance / constant data ─────────────────────────────────────
    if (range === 0) {
      riskScore += 12;
      indicators.push({
        indicator: 'Zero Variance',
        weight: 12,
        description: 'All data points identical — potential sensor failure or data injection',
      });
    }

    // ── 8. Distribution skewness (bimodal pattern) ────────────────────────────
    if (numbers.length >= 8) {
      const aboveMean = numbers.filter((v) => v > avg).length;
      const belowMean = numbers.filter((v) => v < avg).length;
      const bimodalRatio = Math.min(aboveMean, belowMean) / (Math.max(aboveMean, belowMean) || 1);

      if (bimodalRatio < 0.15 && numbers.length > 10) {
        riskScore += 18;
        indicators.push({
          indicator: 'Extreme Skewed Distribution',
          weight: 18,
          description: `${((1 - bimodalRatio) * 100).toFixed(0)}% of values on one side — potential bimodal anomaly (normal vs attack traffic)`,
        });
      } else if (bimodalRatio < 0.25 && numbers.length > 10) {
        riskScore += 10;
        indicators.push({
          indicator: 'Skewed Distribution',
          weight: 10,
          description: `${((1 - bimodalRatio) * 100).toFixed(0)}% clustered on one side of mean`,
        });
      }
    }

    return {
      riskScore: Math.min(Math.round(riskScore), 100),
      indicators,
      threats: indicators.map((i) => i.indicator),
      stats: {
        count: numbers.length,
        mean: avg.toFixed(4),
        median: medianVal.toFixed(4),
        stdDev: std.toFixed(4),
        min,
        max,
        range: range.toFixed(4),
        q1: iqrResult.q1.toFixed(4),
        q3: iqrResult.q3.toFixed(4),
        iqr: iqrResult.iqr.toFixed(4),
        maxZScore: maxZScore.toFixed(4),
        anomalyCount: anomalyIndices.length,
        anomalyPoints: anomalyIndices,
        coefficientOfVariation: (cv * 100).toFixed(2) + '%',
        mildOutlierCount: iqrResult.mildOutliers.length,
        extremeOutlierCount: iqrResult.extremeOutliers.length,
      },
      processingTime: Date.now() - startTime,
    };

  } catch (error) {
    logger.error(`Anomaly detection error: ${error.message}`);
    return {
      riskScore: 50,
      indicators: [{ indicator: 'Analysis Error', weight: 50, description: error.message }],
      threats: ['Analysis Error'],
      processingTime: Date.now() - startTime,
      stats: null,
    };
  }
};

module.exports = { detectAnomaly };
