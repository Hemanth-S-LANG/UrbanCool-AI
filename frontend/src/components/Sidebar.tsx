import React from 'react';
import {
  LayoutDashboard, Thermometer, Leaf, Map,
  Sparkles, TrendingUp, Settings, Flame, Globe, MapPin,
} from 'lucide-react';
import type { Page, BBox } from '../types';

interface NavItem { id: Page; label: string; icon: React.ReactNode }

const NAV_ITEMS: NavItem[] = [
  { id: 'overview',        label: 'Overview',           icon: <LayoutDashboard size={18} /> },
  { id: 'global',          label: '🌍 Global Analysis',  icon: <Globe size={18} /> },
  { id: 'heatmap',         label: 'Heatmap Analysis',   icon: <Thermometer size={18} /> },
  { id: 'vegetation',      label: 'Vegetation',          icon: <Leaf size={18} /> },
  { id: 'landcover',       label: 'Land Cover',          icon: <Map size={18} /> },
  { id: 'recommendations', label: 'Green Space Score',   icon: <Sparkles size={18} /> },
  { id: 'history',         label: 'Historical Trends',   icon: <TrendingUp size={18} /> },
  { id: 'settings',        label: 'Settings',            icon: <Settings size={18} /> },
];

interface Props {
  currentPage: Page;
  onNavigate: (p: Page) => void;
  globalBBox: BBox | null;
}

export const Sidebar: React.FC<Props> = ({ currentPage, onNavigate, globalBBox }) => (
  <aside className="w-64 bg-[#0d1526] border-r border-white/10 flex flex-col">
    {/* Logo */}
    <div className="p-5 border-b border-white/10">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center">
          <Flame size={20} className="text-white" />
        </div>
        <div>
          <div className="font-bold text-white text-base leading-tight">UrbanHeat AI</div>
          <div className="text-xs text-white/40 leading-tight">Climate Intelligence</div>
        </div>
      </div>
    </div>

    {/* Active area badge — shows drawn bbox if set, else Bengaluru default */}
    <div className="px-4 py-3 border-b border-white/10 space-y-2">
      {globalBBox ? (
        <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-lg px-3 py-2">
          <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 mb-1">
            <MapPin size={11} />
            Active Analysis Area
          </div>
          <div className="text-xs font-bold text-white">
            {globalBBox.area_name || 'Custom Area'}
          </div>
          <div className="text-xs text-white/40 mt-0.5 font-mono">
            {globalBBox.min_lat.toFixed(2)}°–{globalBBox.max_lat.toFixed(2)}°N
          </div>
          <div className="text-xs text-white/40 font-mono">
            {globalBBox.min_lon.toFixed(2)}°–{globalBBox.max_lon.toFixed(2)}°E
          </div>
          <div className="text-xs text-emerald-400/70 mt-1">
            Heatmap · Vegetation · Land Cover reflect this area
          </div>
        </div>
      ) : (
        <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-2">
          <div className="text-xs text-white/40 font-medium">Default Study Area</div>
          <div className="text-sm text-white font-semibold">Bengaluru, Karnataka</div>
          <div className="text-xs text-white/30 mt-0.5">Draw an area in Global Analysis to change</div>
        </div>
      )}

      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg px-3 py-2">
        <div className="text-xs text-blue-400 font-medium flex items-center gap-1.5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          Live Satellite Data
        </div>
        <div className="text-xs text-white/40 mt-0.5">Landsat 8/9 · Sentinel-2 · GEE</div>
      </div>
    </div>

    {/* Nav */}
    <nav className="flex-1 p-3 space-y-1">
      {NAV_ITEMS.map(item => (
        <button
          key={item.id}
          onClick={() => onNavigate(item.id)}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
            currentPage === item.id
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              : 'text-white/60 hover:text-white hover:bg-white/5'
          }`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </nav>

    {/* GEE badge */}
    <div className="p-3 border-t border-white/10">
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
        <div className="text-xs text-blue-400 font-semibold mb-1 flex items-center gap-1.5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          GEE Connected
        </div>
        <div className="text-xs text-white/50 leading-relaxed">
          Real Landsat 8/9 and Sentinel-2 data.
        </div>
      </div>
    </div>
  </aside>
);
