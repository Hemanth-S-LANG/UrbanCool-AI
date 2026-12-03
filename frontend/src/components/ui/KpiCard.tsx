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

export const KpiCard: React.FC<Props> = ({ title, value, unit, subtitle, icon, color = 'emerald', trend }) => {
  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    red:     'bg-red-500/10 text-red-400 border-red-500/20',
    amber:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
    blue:    'bg-blue-500/10 text-blue-400 border-blue-500/20',
    purple:  'bg-purple-500/10 text-purple-400 border-purple-500/20',
  };
  const cls = colorMap[color] ?? colorMap.emerald;

  return (
    <div className="bg-[#0d1526] border border-white/10 rounded-xl p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/50 font-medium">{title}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center border ${cls}`}>
          {icon}
        </div>
      </div>
      <div>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold text-white">{value}</span>
          {unit && <span className="text-sm text-white/40">{unit}</span>}
        </div>
        {subtitle && <div className="text-xs text-white/40 mt-0.5">{subtitle}</div>}
      </div>
      {trend && (
        <div className={`text-xs font-medium ${trend.value > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
          {trend.value > 0 ? '▲' : '▼'} {Math.abs(trend.value)} {trend.label}
        </div>
      )}
    </div>
  );
};
