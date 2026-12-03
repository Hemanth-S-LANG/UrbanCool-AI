import React from 'react';

interface Props {
  title: string;
  subtitle: string;
  badge?: string;
  icon?: React.ReactNode;
}

export const PageHeader: React.FC<Props> = ({ title, subtitle, badge, icon }) => (
  <div className="flex items-start justify-between mb-6">
    <div className="flex items-center gap-3">
      {icon && (
        <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-center text-emerald-400">
          {icon}
        </div>
      )}
      <div>
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <p className="text-sm text-white/50 mt-0.5">{subtitle}</p>
      </div>
    </div>
    {badge && (
      <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium px-3 py-1.5 rounded-lg">
        {badge}
      </span>
    )}
  </div>
);
