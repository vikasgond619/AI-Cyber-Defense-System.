import React from 'react';
import { getRiskColor, getRiskLevel } from '../../utils/helpers';

export default function RiskGauge({ score = 0, size = 180 }) {
  const radius = (size / 2) - 20;
  const circumference = Math.PI * radius; // half circle
  const progress = (score / 100) * circumference;
  const color = getRiskColor(score);
  const level = getRiskLevel(score);
  const cx = size / 2;
  const cy = size / 2 + 10;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size * 0.65} viewBox={`0 0 ${size} ${size * 0.65}`}>
        <defs>
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="40%" stopColor="#f59e0b" />
            <stop offset="70%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background arc */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="#1e2d45"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Progress arc */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          filter="url(#glow)"
          className="transition-all duration-1000 ease-out"
        />

        {/* Tick marks */}
        {[0, 25, 50, 75, 100].map((tick) => {
          const angle = (tick / 100) * Math.PI - Math.PI;
          const x1 = cx + (radius - 16) * Math.cos(angle);
          const y1 = cy + (radius - 16) * Math.sin(angle);
          const x2 = cx + (radius - 8) * Math.cos(angle);
          const y2 = cy + (radius - 8) * Math.sin(angle);
          return (
            <line key={tick} x1={x1} y1={y1} x2={x2} y2={y2}
              stroke="#1e2d45" strokeWidth="2" strokeLinecap="round" />
          );
        })}

        {/* Score text */}
        <text x={cx} y={cy - 4} textAnchor="middle" fill={color}
          fontSize="32" fontFamily="JetBrains Mono, monospace" fontWeight="600"
          filter="url(#glow)"
        >
          {score}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fill="#64748b"
          fontSize="11" fontFamily="JetBrains Mono, monospace"
        >
          / 100
        </text>
      </svg>

      {/* Risk level badge */}
      <div className={`px-4 py-1.5 rounded-full font-mono text-sm font-semibold tracking-wider
        risk-badge-${level.toLowerCase()}`}
      >
        {level}
      </div>
    </div>
  );
}
