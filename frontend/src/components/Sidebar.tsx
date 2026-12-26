import React from 'react';
import {
  LayoutDashboard, Thermometer, Leaf, Map,
  Sparkles, TrendingUp, Settings, Flame, Globe, MapPin,
  Sun, Moon,
} from 'lucide-react';
import type { Page, BBox } from '../types';
import type { Theme } from '../hooks/useTheme';

interface NavItem { id: Page; label: string; icon: React.ReactNode }

const NAV_ITEMS: NavItem[] = [
  { id: 'overview',        label: 'Overview',           icon: <LayoutDashboard size={18} /> },
  { id: 'global',          label: '🌍 Global Analysis',  icon: <Globe size={18} /> },
  { id: 'heatmap',         label: 'Heatmap Analysis',   icon: <Thermometer size={18} /> },
  { id: 'vegetation',      label: 'Vegetation',          icon: <Leaf size={18} /> },
  { id: 'landcover',       label: 'Land Cover',          icon: <Map size={18} /> },
  { id: 'recommendations', label: 'AI Recommendations',  icon: <Sparkles size={18} /> },
  { id: 'history',         label: 'Historical Trends',   icon: <TrendingUp size={18} /> },
  { id: 'settings',        label: 'Settings',            icon: <Settings size={18} /> },
];

interface Props {
  currentPage: Page;
  onNavigate: (p: Page) => void;
  globalBBox: BBox | null;
  theme: Theme;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<Props> = ({
  currentPage, onNavigate, globalBBox, theme, onToggleTheme
}) => {
  const isDark = theme === 'dark';

  return (
    <aside className="w-64 flex flex-col flex-shrink-0" style={{
      background: 'var(--bg-card)',
      borderRight: '1px solid var(--border)',
    }}>
      {/* Logo + theme toggle */}
      <div className="p-5 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center">
            <Flame size={20} className="text-white" />
          </div>
          <div>
            <div className="font-bold text-base leading-tight" style={{ color: 'var(--text-primary)' }}>
              UrbanHeat AI
            </div>
            <div className="text-xs leading-tight" style={{ color: 'var(--text-muted)' }}>
              Climate Intelligence
            </div>
          </div>
        </div>

        {/* Theme toggle button */}
        <button
          onClick={onToggleTheme}
          title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
          style={{
            background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
            border: '1px solid var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          {isDark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      {/* Active area badge */}
      <div className="px-4 py-3 space-y-2" style={{ borderBottom: '1px solid var(--border)' }}>
        {globalBBox ? (
          <div className="rounded-lg px-3 py-2" style={{
            background: 'var(--accent-bg)',
            border: '1px solid var(--accent-border)',
          }}>
            <div className="text-xs font-semibold flex items-center gap-1.5 mb-1" style={{ color: 'var(--accent)' }}>
              <MapPin size={11} /> Active Analysis Area
            </div>
            <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {globalBBox.area_name || 'Custom Area'}
            </div>
            <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {globalBBox.min_lat.toFixed(2)}°–{globalBBox.max_lat.toFixed(2)}°N
            </div>
            <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              {globalBBox.min_lon.toFixed(2)}°–{globalBBox.max_lon.toFixed(2)}°E
            </div>
            <div className="text-xs mt-1" style={{ color: 'rgba(16,185,129,0.7)' }}>
              Heatmap · Vegetation · Land Cover reflect this area
            </div>
          </div>
        ) : (
          <div className="rounded-lg px-3 py-2" style={{
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
          }}>
            <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Default Study Area</div>
            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Bengaluru, Karnataka</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Draw an area in Global Analysis to change</div>
          </div>
        )}

        <div className="rounded-lg px-3 py-2" style={{
          background: 'rgba(59,130,246,0.08)',
          border: '1px solid rgba(59,130,246,0.25)',
        }}>
          <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#60a5fa' }}>
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Live Satellite Data
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Landsat 8/9 · Sentinel-2 · GEE</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5">
        {NAV_ITEMS.map(item => {
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
              style={{
                background: active ? 'var(--accent-bg)' : 'transparent',
                border: `1px solid ${active ? 'var(--accent-border)' : 'transparent'}`,
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
              onMouseEnter={e => {
                if (!active) {
                  (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-base)';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-primary)';
                }
              }}
              onMouseLeave={e => {
                if (!active) {
                  (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                  (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)';
                }
              }}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* GEE badge */}
      <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="rounded-lg p-3" style={{
          background: 'rgba(59,130,246,0.08)',
          border: '1px solid rgba(59,130,246,0.25)',
        }}>
          <div className="text-xs font-semibold mb-1 flex items-center gap-1.5" style={{ color: '#60a5fa' }}>
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            GEE Connected
          </div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Real Landsat 8/9 and Sentinel-2 data.
          </div>
        </div>
      </div>
    </aside>
  );
};
