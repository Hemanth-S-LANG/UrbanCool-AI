import React from 'react';
import { Settings, Database, Satellite, Globe } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';

export const SettingsPage: React.FC = () => (
  <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6">
    <PageHeader title="Settings" subtitle="Configure data sources and GEE credentials" icon={<Settings size={20} />} />

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* GEE Setup */}
      <div className=" rounded-xl p-5 space-y-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-500/10 border border-blue-500/30 rounded-lg flex items-center justify-center text-blue-400">
            <Satellite size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">Google Earth Engine</div>
            <div className="text-xs text-amber-400">Not configured — Sample data mode active</div>
          </div>
        </div>
        <div className="space-y-3 text-sm text-white/60">
          <p>To enable live satellite data:</p>
          <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed">
            <li>Go to <span className="text-blue-400">earthengine.google.com</span> and sign up with your Google account</li>
            <li>Fill the form: Institution = your college, Use = Research/Education</li>
            <li>Wait for approval (usually instant for students)</li>
            <li>Run: <code className="bg-white/5 px-1.5 py-0.5 rounded text-emerald-400">earthengine authenticate</code></li>
            <li>Add your credentials to <code className="bg-white/5 px-1 py-0.5 rounded text-white/70">backend/.env</code></li>
          </ol>
        </div>
        <div className="bg-white/5 rounded-lg p-3 font-mono text-xs text-white/50 space-y-1">
          <div># backend/.env</div>
          <div>GEE_SERVICE_ACCOUNT=your@project.iam.gserviceaccount.com</div>
          <div>GEE_KEY_FILE=path/to/key.json</div>
          <div>DATA_MODE=live</div>
        </div>
      </div>

      {/* DB Status */}
      <div className=" rounded-xl p-5 space-y-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-center text-emerald-400">
            <Database size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">PostgreSQL Database</div>
            <div className="text-xs text-emerald-400">Connected · urbanheat_ai</div>
          </div>
        </div>
        <div className="space-y-2 text-xs text-white/50">
          <div className="flex justify-between py-1.5 border-b border-white/5">
            <span>Host</span><span className="text-white/70">localhost:5432</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/5">
            <span>Database</span><span className="text-white/70">urbanheat_ai</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-white/5">
            <span>Version</span><span className="text-white/70">PostgreSQL 18</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span>PostGIS</span><span className="text-amber-400">Not installed (optional)</span>
          </div>
        </div>
      </div>

      {/* Study Area */}
      <div className=" rounded-xl p-5 space-y-3" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-center text-emerald-400">
            <Globe size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">Study Area</div>
            <div className="text-xs text-white/40">Current analysis target</div>
          </div>
        </div>
        <div className="space-y-2 text-xs text-white/50">
          {[
            ['City', 'Bengaluru'],
            ['State', 'Karnataka'],
            ['Country', 'India'],
            ['Center', '12.9716°N, 77.5946°E'],
            ['Bounds', '12.834–13.139°N · 77.46–77.78°E'],
            ['Grid Size', '20×20 (400 cells)'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between py-1.5 border-b border-white/5">
              <span>{k}</span><span className="text-white/70">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Data mode */}
      <div className=" rounded-xl p-5 space-y-3" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <div className="text-sm font-semibold text-white">Current Mode</div>
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
          <div className="text-sm font-bold text-amber-400 mb-2">📊 Sample Data Mode</div>
          <div className="text-xs text-white/50 leading-relaxed">
            All charts, maps and statistics are generated from realistic sample data based on published
            Bengaluru UHI research. Data is spatially and statistically consistent with real observations.
            Connect GEE credentials above to switch to live satellite analysis.
          </div>
        </div>
        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4">
          <div className="text-sm font-bold text-emerald-400 mb-2">🛰 Live Mode (after GEE setup)</div>
          <div className="text-xs text-white/50 leading-relaxed">
            Pulls real Landsat 8/9 LST data and Sentinel-2 NDVI from Google Earth Engine.
            Switch by setting <code className="text-emerald-400">DATA_MODE=live</code> in backend/.env.
          </div>
        </div>
      </div>
    </div>
  </div>
);


