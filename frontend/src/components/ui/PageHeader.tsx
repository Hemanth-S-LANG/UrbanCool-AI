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
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{
          background: 'rgba(16,185,129,0.1)',
          border: '1px solid rgba(16,185,129,0.3)',
          color: '#10b981',
        }}>
          {icon}
        </div>
      )}
      <div>
        <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{subtitle}</p>
      </div>
    </div>
    {badge && (
      <span className="text-xs font-medium px-3 py-1.5 rounded-lg" style={{
        background: 'rgba(245,158,11,0.1)',
        border: '1px solid rgba(245,158,11,0.3)',
        color: '#fbbf24',
      }}>
        {badge}
      </span>
    )}
  </div>
);
