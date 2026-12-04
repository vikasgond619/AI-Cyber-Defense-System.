/**
 * pdfReport.js — Generate a PDF scan report using jsPDF
 * Called from ExplanationPanel "Download Report" button
 */
import { jsPDF } from 'jspdf';

export const downloadReport = (result) => {
  if (!result) return;

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  let y = 20;

  const line = (text, size = 10, bold = false, color = [226, 232, 240]) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...color);
    doc.text(text, 20, y);
    y += size * 0.5 + 3;
  };

  const divider = () => {
    doc.setDrawColor(30, 45, 69);
    doc.line(20, y, W - 20, y);
    y += 5;
  };

  // Background
  doc.setFillColor(8, 12, 20);
  doc.rect(0, 0, W, 297, 'F');

  // Header
  line('CYBERDEFEND AI — THREAT ANALYSIS REPORT', 16, true, [0, 212, 255]);
  line(`Generated: ${new Date().toLocaleString()}`, 9, false, [100, 116, 139]);
  line(`Analysis ID: ${result.analysisId || 'N/A'}`, 9, false, [100, 116, 139]);
  y += 3;
  divider();

  // Risk summary
  const riskColor = result.riskScore >= 70 ? [239, 68, 68] : result.riskScore >= 35 ? [245, 158, 11] : [16, 185, 129];
  line('RISK SUMMARY', 12, true, [0, 212, 255]);
  y += 2;
  line(`Risk Score: ${result.riskScore}/100`, 11, true, riskColor);
  line(`Threat Type: ${result.threatType || result.threatClassification || 'N/A'}`, 10, false);
  line(`Risk Level: ${result.riskLevel || 'N/A'}`, 10, false);
  line(`Scan Type: ${result.type || 'N/A'}`, 10, false);
  if (result.input?.url) line(`URL: ${result.input.url}`, 9, false, [100, 116, 139]);
  y += 3;
  divider();

  // Score breakdown
  if (result.breakdown) {
    line('SCORE BREAKDOWN (Weighted)', 12, true, [0, 212, 255]);
    y += 2;
    const bd = result.breakdown;
    line(`ML Model (40%):      ${bd.ml?.score ?? 'N/A'}/100  →  contributes ${bd.ml?.contribution ?? 0} pts`, 9);
    line(`Keyword Analysis (20%): ${bd.keyword?.score ?? 'N/A'}/100  →  contributes ${bd.keyword?.contribution ?? 0} pts`, 9);
    line(`Domain Analysis (20%):  ${bd.domain?.score ?? 'N/A'}/100  →  contributes ${bd.domain?.contribution ?? 0} pts`, 9);
    line(`Pattern Matching (20%): ${bd.pattern?.score ?? 'N/A'}/100  →  contributes ${bd.pattern?.contribution ?? 0} pts`, 9);
    y += 3;
    divider();
  }

  // XAI Reasons
  if (result.reasons?.length > 0) {
    line('WHY IS THIS RISKY? (Explainable AI)', 12, true, [0, 212, 255]);
    y += 2;
    result.reasons.forEach((r, i) => {
      const wrapped = doc.splitTextToSize(`${i + 1}. ${r}`, W - 45);
      wrapped.forEach((wl) => {
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(226, 232, 240);
        doc.text(wl, 20, y);
        y += 5;
      });
    });
    y += 3;
    divider();
  }

  // ML Result
  if (result.mlResult) {
    line('ML MODEL RESULT (Naive Bayes)', 12, true, [0, 212, 255]);
    y += 2;
    line(`Prediction: ${result.mlResult.prediction}`, 10);
    line(`Confidence: ${(result.mlResult.confidence * 100).toFixed(1)}%`, 10);
    line(`ML Score: ${result.mlResult.mlScore}/100`, 10);
    if (result.mlResult.topFeatures?.length > 0) {
      line(`Top Features: ${result.mlResult.topFeatures.join(', ')}`, 9, false, [100, 116, 139]);
    }
    y += 3;
    divider();
  }

  // Suggested actions
  if (result.suggestedActions?.length > 0) {
    line('RECOMMENDED ACTIONS', 12, true, [0, 212, 255]);
    y += 2;
    result.suggestedActions.forEach((a, i) => {
      line(`${i + 1}. ${a}`, 9);
    });
    y += 3;
    divider();
  }

  // Footer
  y = 285;
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('CyberDefend AI — Explainable AI Cyber Defense System | Confidential Report', 20, y);

  doc.save(`cyberdefend-report-${Date.now()}.pdf`);
};
