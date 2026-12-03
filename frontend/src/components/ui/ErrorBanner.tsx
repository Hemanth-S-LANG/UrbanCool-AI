import React from 'react';
import { AlertCircle } from 'lucide-react';

export const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400">
    <AlertCircle size={18} />
    <span className="text-sm">{message}</span>
  </div>
);
