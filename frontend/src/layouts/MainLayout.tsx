import React from 'react';
import { Sidebar } from '../components/Sidebar';
import type { Page, BBox } from '../types';
import type { Theme } from '../hooks/useTheme';

interface Props {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  globalBBox: BBox | null;
  theme: Theme;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export const MainLayout: React.FC<Props> = ({
  currentPage, onNavigate, globalBBox, theme, onToggleTheme, children
}) => {
  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <Sidebar
        currentPage={currentPage}
        onNavigate={onNavigate}
        globalBBox={globalBBox}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg-base)' }}>
        {children}
      </main>
    </div>
  );
};
