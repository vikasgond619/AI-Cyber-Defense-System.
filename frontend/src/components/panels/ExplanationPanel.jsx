import React, { useState } from 'react';
import {
  ChevronDown, ChevronUp, Shield, Zap, Eye, AlertTriangle,
  Download, Brain, BarChart3, CheckCircle2
} from 'lucide-react';
import { getRiskBadgeClass } from '../../utils/helpers';
import { downloadReport } from '../../utils/pdfReport';
import RiskGauge from '../charts/RiskGauge';
import IndicatorsChart from '../charts/IndicatorsChart';
import RiskProgressBar from '../ui/RiskProgressBar';

function Section({ title, icon: Icon, children, defaultOpen = true, iconColor = 'text-cyber-accent' }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-cyber-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-4 bg-cyber-surface/50 hover:bg-cyber-surface transition-colors"
      >
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 ${iconColor}`} />
          <span className="text-sm font-semibold text-cyber-text">{title}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-cyber-muted" /> : <ChevronDown className="w-4 h-4 text-cyber-muted" />}
      </button>
      {open && <div className="px-5 py-4">{children}</div>}
    </div>
  );
}

export default function ExplanationPanel({ result }) {
  if (!result) {
    return (
      <div className="cyber-card rounded-2xl p-8 flex flex-col items-center justify-center text-center min-h-[320px]">
        <div className="w-16 h-16 rounded-full bg-cyber-surface border border-cyber-border flex items-center justify-center mb-4">
          <Eye className="w-7 h-7 text-cyber-muted" />
        </div>
        <p className="text-cyber-muted text-sm">Submit an analysis to see results here</p>
        <p className="text-cyber-muted/50 text-xs mt-1">AI-powered explanations will appear in this panel</p>
      </div>
    );
  }

  const {
    riskScore, riskLevel, threatType, threatClassification,
    explanation, indicators, suggestedActions, type,
    processingTime, reasons, breakdown, mlResult,
    // File scan specific
    findings, recommendations, fileInfo, clamAvUsed,
  } = result;

  const displayThreat = threatType || threatClassification;
  // Red border highlight when risk >= 60 (updated threshold)
  const isHighRisk = riskScore >= 60;

  return (
    <div
      className={`cyber-card rounded-2xl p-6 space-y-5 animate-fade-in-up transition-all duration-300 ${
        isHighRisk ? 'border-red-500/40 shadow-[0_0_30px_rgba(239,68,68,0.1)]' : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold ${getRiskBadgeClass(riskLevel)}`}>
              {riskLevel}
            </span>
            <span className="px-2.5 py-1 rounded-md text-xs font-mono bg-cyber-surface border border-cyber-border text-cyber-muted">
              {type}
            </span>
            {isHighRisk && (
              <span className="px-2.5 py-1 rounded-md text-xs font-mono bg-red-500/10 border border-red-500/30 text-red-400 animate-pulse">
                ⚠ HIGH RISK
              </span>
            )}
          </div>
          <h3 className="font-display font-semibold text-white text-base leading-snug">
            {displayThreat}
          </h3>
          {processingTime && (
            <p className="font-mono text-xs text-cyber-muted mt-1">Analyzed in {processingTime}ms</p>
          )}
        </div>
        <RiskGauge score={riskScore} size={120} />
      </div>

      {/* Risk Progress Bar */}
      <RiskProgressBar score={riskScore} threatType={displayThreat} />

      {/* Summary */}
      {explanation?.summary && (
        <div className="p-4 rounded-xl bg-cyber-surface border border-cyber-border">
          <p className="text-sm text-cyber-text leading-relaxed">{explanation.summary}</p>
        </div>
      )}

      {/* XAI: WHY is it risky? (reasons array) */}
      {reasons?.length > 0 && (
        <Section title="Why Is This Risky? (Explainable AI)" icon={Brain} iconColor="text-violet-400" defaultOpen={true}>
          <ul className="space-y-2">
            {reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-cyber-text">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-violet-500/20 text-violet-400 font-mono text-xs flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                {r}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* ML Model Result */}
      {mlResult && (
        <Section title="ML Model Analysis (Naive Bayes)" icon={Brain} iconColor="text-cyan-400" defaultOpen={riskScore > 30}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-cyber-surface border border-cyber-border text-center">
                <p className="font-mono text-xs text-cyber-muted mb-1">PREDICTION</p>
                <p className={`font-mono text-sm font-bold capitalize ${mlResult.prediction === 'phishing' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {mlResult.prediction}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-cyber-surface border border-cyber-border text-center">
                <p className="font-mono text-xs text-cyber-muted mb-1">CONFIDENCE</p>
                <p className="font-mono text-sm font-bold text-cyber-accent">
                  {(mlResult.confidence * 100).toFixed(1)}%
                </p>
              </div>
            </div>
            {mlResult.topFeatures?.length > 0 && (
              <div>
                <p className="font-mono text-xs text-cyber-muted mb-2">TOP FLAGGED FEATURES:</p>
                <div className="flex flex-wrap gap-1.5">
                  {mlResult.topFeatures.map((f, i) => (
                    <span key={i} className="px-2 py-1 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 font-mono text-xs">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* Score Breakdown */}
      {breakdown && (
        <Section title="Score Breakdown (Weighted)" icon={BarChart3} iconColor="text-amber-400" defaultOpen={false}>
          <div className="space-y-2">
            {Object.entries(breakdown).map(([key, val]) => (
              <div key={key} className="flex items-center gap-3">
                <span className="font-mono text-xs text-cyber-muted w-28 capitalize">{key} ({val.weight})</span>
                <div className="flex-1 h-2 rounded-full bg-cyber-surface overflow-hidden">
                  <div
                    className="h-full rounded-full bg-cyber-accent/60 transition-all duration-500"
                    style={{ width: `${val.score}%` }}
                  />
                </div>
                <span className="font-mono text-xs text-cyber-text w-8 text-right">{val.score}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* File Scan Findings */}
      {findings?.length > 0 && (
        <Section title="File Scan Findings" icon={Shield} iconColor="text-emerald-400" defaultOpen={true}>
          <div className="space-y-2">
            {findings.map((f, i) => (
              <div key={i} className="font-mono text-xs text-cyber-text bg-cyber-surface rounded-lg px-3 py-2 border border-cyber-border">
                {f}
              </div>
            ))}
          </div>
          {fileInfo && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                ['SHA-256', fileInfo.sha256?.substring(0, 16) + '...'],
                ['Entropy', `${fileInfo.entropy}/8.0`],
                ['Size', `${fileInfo.sizeMB} MB`],
                ['Detected Type', fileInfo.detectedType],
              ].map(([k, v]) => v && (
                <div key={k} className="p-2 rounded bg-cyber-surface border border-cyber-border">
                  <p className="font-mono text-xs text-cyber-muted">{k}</p>
                  <p className="font-mono text-xs text-cyber-text truncate">{v}</p>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {/* Threat Indicators */}
      {indicators?.length > 0 && (
        <Section title="Threat Indicators" icon={AlertTriangle} iconColor="text-amber-400" defaultOpen={riskScore > 30}>
          <IndicatorsChart indicators={indicators} />
        </Section>
      )}

      {/* Analysis Details */}
      {explanation?.details?.length > 0 && (
        <Section title="Analysis Details" icon={Eye} defaultOpen={false}>
          <ul className="space-y-2">
            {explanation.details.map((d, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-cyber-text">
                <span className="text-cyber-accent font-mono mt-0.5 flex-shrink-0">▸</span>
                {d}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Technical Findings */}
      {explanation?.technicalFindings?.length > 0 && (
        <Section title="Technical Findings" icon={Shield} defaultOpen={false}>
          <div className="space-y-2">
            {explanation.technicalFindings.map((f, i) => (
              <div key={i} className="font-mono text-xs text-cyber-muted bg-cyber-surface rounded-lg px-3 py-2 border border-cyber-border">
                {f}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* MITRE ATT&CK Mapping */}
      {result.mitreAttack?.length > 0 && (
        <Section title="MITRE ATT&CK® Framework Mapping" icon={Shield} iconColor="text-orange-400" defaultOpen={true}>
          <div className="flex flex-wrap gap-2">
            {result.mitreAttack.map((t) => (
              <div key={t.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/10 border border-orange-500/30">
                <span className="font-mono text-xs font-bold text-orange-400">{t.id}</span>
                <span className="font-mono text-xs text-cyber-text">— {t.name}</span>
                <span className="font-mono text-[10px] text-cyber-muted bg-cyber-surface px-1.5 py-0.5 rounded">({t.tactic})</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Suggested Actions */}
      {suggestedActions?.length > 0 && (
        <Section title="Recommended Actions" icon={Zap} iconColor="text-green-400" defaultOpen={true}>
          <div className="space-y-2">
            {suggestedActions.map((action, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                <CheckCircle2 className="flex-shrink-0 w-4 h-4 text-green-400 mt-0.5" />
                <span className="text-sm text-cyber-text">{action}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Download Report & SIEM Export */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => downloadReport(result)}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border border-cyber-border text-cyber-muted hover:text-cyber-accent hover:border-cyber-accent/40 font-mono text-xs transition-all"
        >
          <Download className="w-4 h-4" />
          PDF Report
        </button>
        <button
          onClick={() => {
            if (!result.id) return alert('SIEM CEF Export available for saved scan records');
            window.open(`/api/history/export/${result.id}?format=cef`, '_blank');
          }}
          className="flex items-center justify-center gap-2 py-3 rounded-xl border border-cyber-border text-cyber-muted hover:text-cyan-400 hover:border-cyan-500/40 font-mono text-xs transition-all"
        >
          <Shield className="w-4 h-4" />
          Export SIEM (CEF)
        </button>
      </div>
    </div>
  );
}
