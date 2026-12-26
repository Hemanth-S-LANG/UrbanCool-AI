import React from 'react';
import { AlertCircle } from 'lucide-react';

export const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-center gap-3 rounded-xl p-4" style={{
    background: 'rgba(239,68,68,0.1)',
    border: '1px solid rgba(239,68,68,0.3)',
    color: '#f87171',
  }}>
    <AlertCircle size={18} />
    <span className="text-sm">{message}</span>
  </div>
);
