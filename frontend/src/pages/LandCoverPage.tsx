import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import { Map, Info } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { fetchLandCover } from '../services/api';
import type { GeoJSONCollection, LandCoverStat, AnalysisResult, BBox } from '../types';
import { landCoverColor } from '../utils/colors';
import { card, cardSection, cardTop, textPrimary, textSecondary, textMuted, tooltipStyle, trackBg } from '../utils/theme';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

// Module-level cache — survives page navigation, cleared on browser refresh
let _defaultLcCache: GeoJSONCollection | null = null;

interface Props {
  globalResult: AnalysisResult | null;
  globalBBox: BBox | null;
}

export const LandCoverPage: React.FC<Props> = ({ globalResult }) => {
  const [geojson, setGeojson] = useState<GeoJSONCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isGlobal = !!globalResult;
  const areaLabel = globalResult?.area_name ?? 'Bengaluru, Karnataka';
  const mapCenter: [number, number] = globalResult
    ? [(globalResult.bbox.min_lat + globalResult.bbox.max_lat) / 2,
       (globalResult.bbox.min_lon + globalResult.bbox.max_lon) / 2]
    : [12.9716, 77.5946];

  useEffect(() => {
    if (globalResult) {
      // Build stats from land cover layer
      const lc = globalResult.landcover_layer;
      const counts: Record<string, number> = {};
      lc.features.forEach(f => {
        const c = f.properties?.land_cover_class as string;
        if (c) counts[c] = (counts[c] ?? 0) + 1;
      });
      const total = lc.features.length || 1;
      const stats: LandCoverStat[] = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => ({
          class: k,
          count: v,
          percentage: Math.round(v / total * 1000) / 10,
          color: landCoverColor[k] ?? '#aaa',
        }));
      setGeojson({ ...lc, statistics: stats, data_mode: globalResult.data_mode } as unknown as GeoJSONCollection);
      setLoading(false);
      return;
    }
    // Use module-level cache to avoid re-fetching on every navigation
    if (_defaultLcCache) {
      setGeojson(_defaultLcCache);
      setLoading(false);
      return;
    }
    fetchLandCover(1)
      .then(data => { _defaultLcCache = data; setGeojson(data); })
      .catch(() => setError('Failed to load land cover data.'))
      .finally(() => setLoading(false));
  }, [globalResult]);

  if (loading) return <div className="p-8"><LoadingSpinner message="Loading land cover..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;

  const stats: LandCoverStat[] = geojson?.statistics ?? [];

  const styleFeature = (feature: GeoJSON.Feature | undefined) => ({
    fillColor: landCoverColor[feature?.properties?.land_cover_class as string] ?? '#aaa',
    fillOpacity: 0.80,
    color: 'rgba(255,255,255,0.08)',
    weight: 0.5,
  });

  const pieData = stats.map(s => ({ name: s.class, value: s.percentage, color: s.color }));

  const CLASS_LABELS: Record<string, string> = {
    trees: 'Trees', grass: 'Grass', built: 'Built-up',
    bare: 'Bare Ground', water: 'Water Bodies', shrub: 'Shrub', crops: 'Crops',
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6">
      <PageHeader
        title="Land Cover Classification"
        subtitle={`Google Dynamic World · ${areaLabel}`}
        badge={isGlobal ? `🌍 ${areaLabel}` : 'Bengaluru Default'}
        icon={<Map size={20} />}
      />

      {isGlobal && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-emerald-400">
          <Info size={15} />
          Showing land cover for your drawn area: <strong>{areaLabel}</strong>.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl overflow-hidden" style={card}>
          <div className="p-3 flex items-center" style={cardSection}>
            <span className="text-sm font-medium" style={textPrimary}>Land Cover Map</span>
          </div>
          <div className="map-container-sm">
            <MapContainer center={mapCenter} zoom={11} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
              {geojson && (
                <GeoJSON key={`landcover-${areaLabel}`} data={geojson as GeoJSON.FeatureCollection} style={styleFeature} />
              )}
            </MapContainer>
          </div>
          <div className="p-3 flex items-center gap-3 flex-wrap" style={cardTop}>
            {Object.entries(landCoverColor).map(([cls, col]) => (
              <div key={cls} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm" style={{ background: col }} />
                <span className="text-xs" style={textMuted}>{CLASS_LABELS[cls] ?? cls}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl p-4" style={card}>
            <h3 className="text-sm font-semibold mb-3" style={textPrimary}>Class Distribution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value">
                  {pieData.map((e, i) => <Cell key={i} fill={e.color} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}%`]} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11, color: 'var(--text-secondary)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-xl p-4" style={card}>
            <h3 className="text-sm font-semibold mb-3" style={textPrimary}>Class Breakdown</h3>
            <div className="space-y-2">
              {stats.map(s => (
                <div key={s.class}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5" style={textSecondary}>
                      <span className="inline-block w-2 h-2 rounded-sm" style={{ background: s.color }} />
                      {CLASS_LABELS[s.class] ?? s.class}
                    </span>
                    <span className="font-medium" style={textPrimary}>{s.percentage}%</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={trackBg}>
                    <div className="h-full rounded-full" style={{ width: `${s.percentage}%`, background: s.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl p-4" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.25)' }}>
            <div className="text-xs font-semibold mb-2" style={{ color: '#60a5fa' }}>Data Source</div>
            <div className="text-xs leading-relaxed" style={textSecondary}>
              Google Dynamic World V1 — a 10m near real-time land use/land cover dataset trained using
              Sentinel-2 imagery with 9 land cover classes.
            </div>
            <div className="text-xs mt-2" style={textMuted}>GOOGLE/DYNAMICWORLD/V1</div>
          </div>
        </div>
      </div>
    </div>
  );
};


