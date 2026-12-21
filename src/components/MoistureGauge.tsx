import React from 'react';
import { getMoistureMeta } from '../utils/farmHelpers';

interface MoistureGaugeProps {
  value: number;
  label?: string;
}

export const MoistureGauge: React.FC<MoistureGaugeProps> = ({ value, label = 'ความชื้นดินเฉลี่ย' }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const meta = getMoistureMeta(clamped);

  // Semicircle path math
  const r = 68;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-44 h-26">
        <svg viewBox="0 0 160 95" className="w-full h-full overflow-visible">
          {/* Background track */}
          <path
            d="M 12 82 A 68 68 0 0 1 148 82"
            fill="none"
            stroke="#E5ECE7"
            strokeWidth="13"
            strokeLinecap="round"
          />
          {/* Value arc */}
          <path
            d="M 12 82 A 68 68 0 0 1 148 82"
            fill="none"
            stroke={meta.color}
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.55s ease, stroke 0.35s ease' }}
          />
          {/* Subtle scale ticks */}
          <text x="12" y="94" fontSize="9" fill="#667B6E" textAnchor="middle">0</text>
          <text x="80" y="8" fontSize="9" fill="#667B6E" textAnchor="middle">50</text>
          <text x="148" y="94" fontSize="9" fill="#667B6E" textAnchor="middle">100</text>
        </svg>
        <div className="absolute inset-x-0 bottom-2 text-center">
          <div className="text-3xl font-bold tabular-nums leading-none" style={{ color: meta.color }}>
            {clamped}%
          </div>
          <div className="text-[11px] font-medium mt-1" style={{ color: meta.textColor }}>
            {meta.shortLabel}
          </div>
        </div>
      </div>
      <div className="text-xs text-[#51665A] mt-1">{label}</div>
    </div>
  );
};

interface WaterTankVisualProps {
  currentL: number;
  capacityL: number;
  minProtectPct: number;
}

export const WaterTankVisual: React.FC<WaterTankVisualProps> = ({
  currentL,
  capacityL,
  minProtectPct,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((currentL / Math.max(1, capacityL)) * 100)));
  const low = pct <= minProtectPct;
  const fillColor = low ? '#DC2626' : pct <= 35 ? '#D97706' : '#0284C7';

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-18 h-28 rounded-xl border-2 border-[#94A89B] bg-[#EEF4F0] overflow-hidden shrink-0">
        {/* Minimum protection line */}
        <div
          className="absolute inset-x-0 border-t border-dashed border-[#DC2626] z-10"
          style={{ bottom: `${minProtectPct}%` }}
        />
        {/* Water fill */}
        <div
          className="absolute inset-x-0 bottom-0 transition-all duration-500"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(180deg, ${fillColor}CC 0%, ${fillColor} 100%)`,
          }}
        />
        {/* Percentage centered */}
        <div className="absolute inset-0 flex items-center justify-center z-20">
          <span className="text-sm font-bold tabular-nums text-[#0F172A] bg-white/80 px-1.5 py-0.5 rounded">
            {pct}%
          </span>
        </div>
      </div>

      <div className="space-y-1.5 min-w-0">
        <div className="text-2xl font-bold tabular-nums text-[#112119]">
          {Math.round(currentL)} <span className="text-sm font-normal text-[#51665A]">/ {capacityL} ลิตร</span>
        </div>
        <div className="text-xs" style={{ color: low ? '#991B1B' : '#51665A' }}>
          {low
            ? `ต่ำกว่าเกณฑ์ป้องกัน (${minProtectPct}%) ปั๊มถูกตัดการทำงาน`
            : `ระดับน้ำปลอดภัย · จุดตัดป้องกัน ${minProtectPct}%`}
        </div>
      </div>
    </div>
  );
};
