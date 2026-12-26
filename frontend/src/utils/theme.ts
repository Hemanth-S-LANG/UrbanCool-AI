/**
 * Inline style helpers that use CSS variables.
 * These respond to the light/dark theme automatically.
 * Use these instead of hardcoded Tailwind bg/border/text classes.
 */

export const card: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border)',
};

export const cardSection: React.CSSProperties = {
  borderBottom: '1px solid var(--border)',
};

export const cardTop: React.CSSProperties = {
  borderTop: '1px solid var(--border)',
};

export const textPrimary: React.CSSProperties   = { color: 'var(--text-primary)' };
export const textSecondary: React.CSSProperties = { color: 'var(--text-secondary)' };
export const textMuted: React.CSSProperties     = { color: 'var(--text-muted)' };
export const textFaint: React.CSSProperties     = { color: 'var(--text-faint)' };

export const trackBg: React.CSSProperties = { background: 'rgba(128,128,128,0.15)' };
export const inputStyle: React.CSSProperties = {
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
};

export const tooltipStyle = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text-primary)',
  fontSize: 11,
};

// Declare React namespace for CSSProperties
import type React from 'react';
