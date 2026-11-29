import React from 'react';

interface BarDatum {
  label: string;
  value: number;
  color?: string;
}

export const HorizontalBarChart: React.FC<{
  data: BarDatum[];
  emptyMessage?: string;
  unit?: string;
}> = ({ data, emptyMessage = 'No recorded observations yet.', unit = '' }) => {
  if (data.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
        {emptyMessage}
      </div>
    );
  }

  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.max(2, Math.round((item.value / max) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium capitalize">{item.label}</span>
              <span className="font-mono tabular-nums text-slate-300">
                {item.value}
                {unit}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-900 rounded-sm overflow-hidden border border-slate-800">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color || '#06b6d4',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface TimePoint {
  label: string;
  value: number;
  secondary?: number;
}

export const TelemetryLineChart: React.FC<{
  data: TimePoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  height?: number;
}> = ({ data, primaryLabel, secondaryLabel, height = 180 }) => {
  const width = 620;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  if (data.length === 0) {
    return (
      <div className="h-[180px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-lg">
        Start a live feed or video analysis to record time-series telemetry.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondary ?? 0))
  );

  const toX = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const toY = (v: number) => padT + innerH - (v / maxVal) * innerH;

  const primaryPoints = data.map((d, i) => `${toX(i).toFixed(1)},${toY(d.value).toFixed(1)}`).join(' ');
  const secondaryPoints = secondaryLabel
    ? data.map((d, i) => `${toX(i).toFixed(1)},${toY(d.secondary ?? 0).toFixed(1)}`).join(' ')
    : '';

  const areaPoints = `${toX(0).toFixed(1)},${(padT + innerH).toFixed(1)} ${primaryPoints} ${toX(data.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)}`;

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-5 mb-2 text-xs text-slate-400">
        <span className="flex items-center gap-2">
          <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block border-t border-dashed border-emerald-400" />
            {secondaryLabel}
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          const tickVal = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#1e293b" strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#64748b" fontSize="10" fontFamily="JetBrains Mono">
                {tickVal}
              </text>
            </g>
          );
        })}

        <polygon points={areaPoints} fill="rgba(6, 182, 212, 0.12)" />
        <polyline
          fill="none"
          stroke="#06b6d4"
          strokeWidth="2"
          strokeLinejoin="round"
          points={primaryPoints}
        />

        {secondaryLabel && secondaryPoints && (
          <polyline
            fill="none"
            stroke="#10b981"
            strokeWidth="1.75"
            strokeDasharray="4 3"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}

        {data.map((d, i) => {
          const showLabel = data.length <= 8 || i % Math.ceil(data.length / 6) === 0 || i === data.length - 1;
          return (
            <g key={`${d.label}-${i}`}>
              <circle cx={toX(i)} cy={toY(d.value)} r="2.5" fill="#06b6d4" />
              {showLabel && (
                <text
                  x={toX(i)}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
