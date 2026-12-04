import React from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { getRiskColor } from '../../utils/helpers';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-cyber-card border border-cyber-border rounded-lg p-3 shadow-xl">
      <p className="font-mono text-xs text-cyber-muted mb-1">{label}</p>
      <p className="font-mono text-sm font-semibold text-white">
        {payload[0]?.value} scans
      </p>
      {payload[1] && (
        <p className="font-mono text-xs" style={{ color: getRiskColor(payload[1].value) }}>
          Avg risk: {Number(payload[1].value).toFixed(0)}/100
        </p>
      )}
    </div>
  );
};

export default function TrendChart({ data = [] }) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-40 text-cyber-muted text-sm">
        No trend data yet
      </div>
    );
  }

  const formatted = data.map((d) => ({
    date: d._id,
    scans: d.count,
    avgRisk: Number(d.avgRisk?.toFixed(1)) || 0,
  }));

  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={formatted} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e2d45" />
        <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'JetBrains Mono' }}
          tickFormatter={(v) => v.slice(5)} />
        <YAxis tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'JetBrains Mono' }} />
        <Tooltip content={<CustomTooltip />} />
        <ReferenceLine y={70} stroke="#ef444440" strokeDasharray="3 3" />
        <Area type="monotone" dataKey="scans" stroke="#00d4ff" strokeWidth={2}
          fill="url(#scanGrad)" dot={false} />
        <Area type="monotone" dataKey="avgRisk" stroke="#f97316" strokeWidth={2}
          fill="url(#riskGrad)" dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
