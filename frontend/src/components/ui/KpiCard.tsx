import React from 'react';

interface Props {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: React.ReactNode;
  color?: string;
  trend?: { value: number; label: string };
}

const colorMap: Record<string, { icon: string; value: string }> = {
  emerald: { icon: '#10b981', value: '#10b981' },
  red:     { icon: '#f87171', value: '#f87171' },
  amber:   { icon: '#fbbf24', value: '#fbbf24' },
  blue:    { icon: '#60a5fa', value: '#60a5fa' },
  purple:  { icon: '#c084fc', value: '#c084fc' },
};

export const KpiCard: React.FC<Props> = ({ title, value, unit, subtitle, icon, color = 'emerald', trend }) => {
  const c = colorMap[color] ?? colorMap.emerald;

  return (
    <div className="rounded-xl p-5 flex flex-col gap-3" style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
    }}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{title}</span>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{
          background: c.icon + '18',
          border: `1px solid ${c.icon}30`,
          color: c.icon,
        }}>
          {icon}
        </div>
      </div>
      <div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{value}</span>
          {unit && <span className="text-sm" style={{ color: 'var(--text-muted)' }}>{unit}</span>}
        </div>
        {subtitle && <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{subtitle}</div>}
      </div>
      {trend && (
        <div className="text-xs font-medium" style={{ color: trend.value > 0 ? '#f87171' : '#34d399' }}>
          {trend.value > 0 ? '▲' : '▼'} {Math.abs(trend.value)} {trend.label}
        </div>
      )}
    </div>
  );
};
