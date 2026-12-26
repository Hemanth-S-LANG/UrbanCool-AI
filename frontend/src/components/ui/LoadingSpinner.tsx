import React from 'react';

export const LoadingSpinner: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center h-64 gap-4">
    <div className="w-10 h-10 border-2 rounded-full animate-spin" style={{
      borderColor: 'rgba(16,185,129,0.3)',
      borderTopColor: '#10b981',
    }} />
    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{message}</p>
  </div>
);
