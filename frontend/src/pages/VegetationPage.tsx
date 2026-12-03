import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import { Leaf } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { fetchNDVI, fetchVegetationStats } from '../services/api';
import type { GeoJSONCollection, VegetationStats } from '../types';
import { ndviColor } from '../utils/colors';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

export const VegetationPage: React.FC = () => {
  const [geojson, setGeojson] = useState<GeoJSONCollection | null>(null);
  const [stats, setStats] = useState<VegetationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchNDVI(1), fetchVegetationStats(1)])
      .then(([g, s]) => { setGeojson(g); setStats(s); })
      .catch(() => setError('Failed to load vegetation data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8"><LoadingSpinner message="Loading vegetation data..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;

  const styleFeature = (feature: GeoJSON.Feature | undefined) => ({
    fillColor: ndviColor(feature?.properties?.ndvi as number ?? 0),
    fillOpacity: 0.75,
    color: 'rgba(255,255,255,0.08)',
    weight: 0.5,
  });

  const distColors = ['#166534', '#16a34a', '#86efac', '#6b7280'];

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Vegetation & NDVI Analysis"
        subtitle="Sentinel-2 derived NDVI · Bengaluru, Karnataka"
        badge="Sample Data"
        icon={<Leaf size={20} />}
      />

      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Avg NDVI', val: stats?.avg_ndvi.toFixed(3), color: 'text-emerald-400' },
          { label: 'Vegetation Cover', val: `${stats?.vegetation_coverage_pct}%`, color: 'text-green-400' },
          { label: 'Low Vegetation', val: `${stats?.low_vegetation_pct}%`, color: 'text-amber-400' },
          { label: 'Built-up / Bare', val: `${stats?.built_up_pct}%`, color: 'text-gray-400' },
        ].map(s => (
          <div key={s.label} className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
            <div className="text-xs text-white/40">{s.label}</div>
            <div className={`text-2xl font-bold ${s.color} mt-1`}>{s.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0d1526] border border-white/10 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-white/10">
            <span className="text-sm font-medium text-white">NDVI Vegetation Map</span>
          </div>
          <div style={{ height: 460 }}>
            <MapContainer center={[12.9716, 77.5946]} zoom={11} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
              {geojson && (
                <GeoJSON key="ndvi" data={geojson as GeoJSON.FeatureCollection} style={styleFeature} />
              )}
            </MapContainer>
          </div>
          <div className="p-3 flex items-center gap-4 flex-wrap">
            {[
              { label: 'Dense (>0.5)', color: '#166534' },
              { label: 'Moderate (0.3-0.5)', color: '#16a34a' },
              { label: 'Sparse (0.1-0.3)', color: '#86efac' },
              { label: 'Built-up (<0.1)', color: '#6b7280' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm" style={{ background: l.color }} />
                <span className="text-xs text-white/50">{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white mb-3">NDVI Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={stats?.ndvi_distribution} layout="vertical" barSize={16}>
                <XAxis type="number" tick={{ fill: '#ffffff40', fontSize: 10 }} axisLine={false} tickLine={false} unit="%" />
                <YAxis type="category" dataKey="category" tick={{ fill: '#ffffff60', fontSize: 10 }} axisLine={false} tickLine={false} width={130} />
                <Tooltip contentStyle={{ background: '#0d1526', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 11 }} formatter={(v: number) => [`${v}%`]} />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {stats?.ndvi_distribution.map((_, i) => <Cell key={i} fill={distColors[i]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Index Explanation</h3>
            {[
              { name: 'NDVI', desc: 'Normalized Difference Vegetation Index. >0.4 = dense vegetation, <0.1 = built-up.' },
              { name: 'NDBI', desc: 'Normalized Difference Built-up Index. Higher values indicate more impervious surfaces.' },
              { name: 'NDWI', desc: 'Normalized Difference Water Index. Positive values indicate water bodies.' },
            ].map(item => (
              <div key={item.name} className="border border-white/5 rounded-lg p-3">
                <div className="text-xs font-semibold text-emerald-400 mb-1">{item.name}</div>
                <div className="text-xs text-white/50 leading-relaxed">{item.desc}</div>
              </div>
            ))}
          </div>

          <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4">
            <div className="text-xs font-semibold text-emerald-400 mb-2">Formula</div>
            <div className="font-mono text-xs text-white/70 space-y-1">
              <div>NDVI = (B8 - B4) / (B8 + B4)</div>
              <div>NDBI = (B11 - B8) / (B11 + B8)</div>
              <div>NDWI = (B3 - B8) / (B3 + B8)</div>
            </div>
            <div className="text-xs text-white/30 mt-2">Source: Sentinel-2 MSI bands</div>
          </div>
        </div>
      </div>
    </div>
  );
};
