import React from 'react';
import { getRiskColor } from '../../utils/helpers';

export default function IndicatorsChart({ indicators = [] }) {
  if (!indicators.length) return null;

  const sorted = [...indicators]
    .filter((i) => i.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);

  const maxWeight = Math.max(...sorted.map((i) => i.weight), 1);

  return (
    <div className="space-y-3">
      {sorted.map((item, idx) => {
        const pct = (item.weight / maxWeight) * 100;
        const color = getRiskColor((item.weight / 50) * 100);
        return (
          <div key={idx} className="group">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-cyber-text font-medium truncate max-w-[200px]" title={item.indicator}>
                {item.indicator}
              </span>
              <span className="font-mono text-xs ml-2 flex-shrink-0" style={{ color }}>
                +{item.weight}
              </span>
            </div>
            <div className="h-2 bg-cyber-border rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${color}80, ${color})`,
                  boxShadow: `0 0 6px ${color}40`,
                }}
              />
            </div>
            {item.description && (
              <p className="text-xs text-cyber-muted mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {item.description}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
