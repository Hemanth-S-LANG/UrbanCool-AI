import React, { useState } from 'react';
import { Sidebar } from '../components/Sidebar';
import { Menu, X } from 'lucide-react';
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
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleNavigate = (page: Page) => {
    onNavigate(page);
    setSidebarOpen(false); // close drawer on mobile after navigation
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>

      {/* ── Mobile overlay backdrop ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar — always visible on lg+, slide-in drawer on mobile ── */}
      <div
        className={`
          fixed inset-y-0 left-0 z-40 transition-transform duration-300 ease-in-out
          lg:static lg:translate-x-0 lg:z-auto
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        style={{ width: 256 }}
      >
        <Sidebar
          currentPage={currentPage}
          onNavigate={handleNavigate}
          globalBBox={globalBBox}
          theme={theme}
          onToggleTheme={onToggleTheme}
        />
      </div>

      {/* ── Main content ── */}
      <main
        className="flex-1 overflow-y-auto min-w-0"
        style={{ background: 'var(--bg-base)' }}
      >
        {/* Mobile top bar */}
        <div
          className="sticky top-0 z-20 flex items-center gap-3 px-4 py-3 lg:hidden"
          style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border)' }}
        >
          <button
            onClick={() => setSidebarOpen(true)}
            className="w-9 h-9 flex items-center justify-center rounded-lg"
            style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-emerald-500 rounded-md flex items-center justify-center">
              <span className="text-white text-xs font-bold">🔥</span>
            </div>
            <span className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>UrbanHeat AI</span>
          </div>
          <button
            onClick={onToggleTheme}
            className="ml-auto w-8 h-8 flex items-center justify-center rounded-lg"
            style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        {children}
      </main>
    </div>
  );
};
