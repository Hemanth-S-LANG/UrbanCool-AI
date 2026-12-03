import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import { Thermometer, Leaf, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, RadialBarChart, RadialBar } from 'recharts';
import { fetchTemperatureHeatmap, fetchTemperatureStats } from '../services/api';
import type { GeoJSONCollection, TemperatureStats } from '../types';
import { heatRiskColor, heatRiskLabel, tempColor } from '../utils/colors';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

// Interpret NDVI value as plain English
function ndviLabel(ndvi: number): string {
  if (ndvi > 0.5) return 'Dense Vegetation';
  if (ndvi > 0.3) return 'Moderate Vegetation';
  if (ndvi > 0.1) return 'Sparse / Thin Vegetation';
  if (ndvi > 0.0) return 'Bare Soil / Dry Grass';
  return 'Built-up / Concrete / Water';
}

// What the heat risk means in plain language
function riskInterpretation(risk: string, temp: number): string {
  switch (risk) {
    case 'very_high':
      return `Extreme UHI zone. Surface temperature ${temp.toFixed(1)}°C is critically high. Dense built-up area with minimal vegetation. Immediate green intervention needed.`;
    case 'high':
      return `Significant heat stress. Surface at ${temp.toFixed(1)}°C — typical of dense urban areas with little tree cover. Priority area for shade trees and green corridors.`;
    case 'moderate':
      return `Moderate heat loading at ${temp.toFixed(1)}°C. Mix of built-up and some vegetation. Green space expansion would reduce temperatures further.`;
    case 'low':
      return `Relatively cool zone at ${temp.toFixed(1)}°C. Likely has tree cover, parks or water bodies nearby. Maintain and expand existing green cover.`;
    default:
      return '';
  }
}

function getRiskIcon(risk: string) {
  switch (risk) {
    case 'very_high': return <AlertTriangle size={16} className="text-red-400" />;
    case 'high':      return <AlertTriangle size={16} className="text-orange-400" />;
    case 'moderate':  return <Info size={16} className="text-amber-400" />;
    case 'low':       return <CheckCircle size={16} className="text-emerald-400" />;
    default:          return null;
  }
}

export const HeatmapPage: React.FC = () => {
  const [geojson, setGeojson] = useState<GeoJSONCollection | null>(null);
  const [stats, setStats] = useState<TemperatureStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    Promise.all([fetchTemperatureHeatmap(1), fetchTemperatureStats(1)])
      .then(([g, s]) => { setGeojson(g); setStats(s); })
      .catch(() => setError('Failed to load temperature data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8"><LoadingSpinner message="Fetching temperature data..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;

  const styleFeature = (feature: GeoJSON.Feature | undefined) => {
    const temp = feature?.properties?.surface_temperature as number ?? 30;
    const isSelected = selected && selected.grid_id === feature?.properties?.grid_id;
    return {
      fillColor: tempColor(temp),
      fillOpacity: isSelected ? 1.0 : 0.72,
      color: isSelected ? '#ffffff' : 'rgba(255,255,255,0.08)',
      weight: isSelected ? 2.5 : 0.5,
    };
  };

  const onEach = (feature: GeoJSON.Feature, layer: L.Layer) => {
    // Hover tooltip
    layer.bindTooltip(
      `<div style="background:#0d1526;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;color:#fff;font-size:12px;min-width:160px">
        <div style="font-weight:600;margin-bottom:4px">${feature.properties?.grid_id}</div>
        <div>🌡 ${(feature.properties?.surface_temperature as number).toFixed(1)}°C</div>
        <div>🌿 NDVI: ${feature.properties?.ndvi}</div>
        <div style="margin-top:4px;color:${heatRiskColor(feature.properties?.heat_risk as string)};font-weight:600">
          ${heatRiskLabel(feature.properties?.heat_risk as string)} Risk
        </div>
      </div>`,
      { sticky: true, opacity: 1, className: 'custom-tooltip' }
    );
    // Click → select
    layer.on('click', () => setSelected(feature.properties as Record<string, unknown>));
  };

  const distData = stats?.temperature_distribution.slice(0, 20) ?? [];
  const sel = selected;
  const selTemp = sel ? sel.surface_temperature as number : null;
  const selRisk = sel ? sel.heat_risk as string : null;
  const selNdvi = sel ? sel.ndvi as number : null;

  // Temperature gauge data for recharts
  const gaugeData = selTemp ? [{ value: Math.round(((selTemp - 26) / 20) * 100), fill: tempColor(selTemp) }] : [];

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Urban Heat Island Heatmap"
        subtitle="Land Surface Temperature (LST) — hover any cell to preview, click for full analysis"
        badge="Sample Data"
        icon={<Thermometer size={20} />}
      />

      {/* Top stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Avg LST', val: `${stats?.avg_temperature.toFixed(1)}°C`, color: 'text-amber-400', sub: 'City average' },
          { label: 'Max LST', val: `${stats?.max_temperature.toFixed(1)}°C`, color: 'text-red-400', sub: 'Peak hotspot' },
          { label: 'Min LST', val: `${stats?.min_temperature.toFixed(1)}°C`, color: 'text-blue-400', sub: 'Coolest zone' },
          { label: 'Heat Hotspots', val: `${(stats?.risk_distribution.high ?? 0) + (stats?.risk_distribution.very_high ?? 0)}`, color: 'text-orange-400', sub: 'High + Very High risk' },
        ].map(s => (
          <div key={s.label} className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
            <div className="text-xs text-white/40">{s.label}</div>
            <div className={`text-2xl font-bold ${s.color} mt-1`}>{s.val}</div>
            <div className="text-xs text-white/30 mt-1">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map */}
        <div className="lg:col-span-2 bg-[#0d1526] border border-white/10 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-sm font-medium text-white">LST Heatmap · Bengaluru</span>
            <span className="text-xs text-white/40">🖱 Hover to preview · Click for full analysis</span>
          </div>
          <div style={{ height: 480 }}>
            <MapContainer center={[12.9716, 77.5946]} zoom={11} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              {geojson && (
                <GeoJSON
                  key={`heatmap-${selected?.grid_id ?? 'none'}`}
                  data={geojson as GeoJSON.FeatureCollection}
                  style={styleFeature}
                  onEachFeature={onEach}
                />
              )}
            </MapContainer>
          </div>
          {/* Legend */}
          <div className="p-3 flex items-center gap-4 flex-wrap border-t border-white/5">
            {[
              { label: 'Low  < 32°C', color: '#6ee7b7' },
              { label: 'Moderate 32–36°C', color: '#fde047' },
              { label: 'High  36–40°C', color: '#f97316' },
              { label: 'Very High  > 40°C', color: '#dc2626' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm" style={{ background: l.color }} />
                <span className="text-xs text-white/50">{l.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right panel: Area Analysis */}
        <div className="space-y-4">

          {/* ---- SELECTED CELL ANALYSIS ---- */}
          {sel && selTemp !== null && selRisk !== null && selNdvi !== null ? (
            <>
              {/* Header */}
              <div className="rounded-xl p-4 border" style={{
                background: heatRiskColor(selRisk) + '15',
                borderColor: heatRiskColor(selRisk) + '40',
              }}>
                <div className="flex items-center gap-2 mb-1">
                  {getRiskIcon(selRisk)}
                  <span className="text-sm font-bold text-white">{sel.grid_id as string}</span>
                </div>
                <div className="text-xs font-semibold mb-3" style={{ color: heatRiskColor(selRisk) }}>
                  {heatRiskLabel(selRisk)} Heat Risk Zone
                </div>
                <div className="text-xs text-white/50 leading-relaxed">
                  {riskInterpretation(selRisk, selTemp)}
                </div>
              </div>

              {/* Temperature + NDVI gauges */}
              <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
                <div className="text-xs font-semibold text-white/60 mb-3 uppercase tracking-wide">Surface Measurements</div>

                {/* Temperature bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/50 flex items-center gap-1"><Thermometer size={12}/> Land Surface Temp</span>
                    <span className="font-bold text-white">{selTemp.toFixed(2)}°C</span>
                  </div>
                  <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{
                      width: `${Math.min(100, ((selTemp - 26) / 20) * 100)}%`,
                      background: `linear-gradient(to right, #6ee7b7, ${tempColor(selTemp)})`,
                    }} />
                  </div>
                  <div className="flex justify-between text-xs text-white/20 mt-0.5">
                    <span>26°C (cool)</span><span>46°C (extreme)</span>
                  </div>
                </div>

                {/* NDVI bar */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/50 flex items-center gap-1"><Leaf size={12}/> NDVI</span>
                    <span className="font-bold text-white">{selNdvi.toFixed(3)}</span>
                  </div>
                  <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{
                      width: `${Math.min(100, Math.max(0, (selNdvi + 0.15) / 0.9 * 100))}%`,
                      background: selNdvi > 0.3 ? '#16a34a' : selNdvi > 0.1 ? '#86efac' : '#6b7280',
                    }} />
                  </div>
                  <div className="text-xs text-white/40 mt-1">{ndviLabel(selNdvi)}</div>
                </div>
              </div>

              {/* Detailed metrics */}
              <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
                <div className="text-xs font-semibold text-white/60 mb-3 uppercase tracking-wide">Grid Details</div>
                <div className="space-y-2">
                  {[
                    ['Coordinates', `${(sel.latitude as number).toFixed(4)}°N, ${(sel.longitude as number).toFixed(4)}°E`],
                    ['Surface Temp', `${selTemp.toFixed(2)}°C`],
                    ['Heat Risk', heatRiskLabel(selRisk)],
                    ['NDVI', `${selNdvi.toFixed(3)}`],
                    ['Vegetation', ndviLabel(selNdvi)],
                    ['Data Source', 'Landsat 8/9 (sample)'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between items-start text-xs py-1 border-b border-white/5 last:border-0">
                      <span className="text-white/40">{k}</span>
                      <span className="text-white font-medium text-right max-w-[55%]">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendation hint */}
              <div className={`rounded-xl p-3 border text-xs leading-relaxed ${
                selRisk === 'very_high' || selRisk === 'high'
                  ? 'bg-red-500/5 border-red-500/20 text-red-300/70'
                  : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-300/70'
              }`}>
                {selRisk === 'very_high' || selRisk === 'high'
                  ? '🌳 This area is a candidate for tree plantation / green-space development. Check the AI Recommendations page.'
                  : '✅ This area has acceptable heat levels. Maintain existing vegetation.'}
              </div>
            </>
          ) : (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-6 text-center">
              <div className="text-3xl mb-3">🗺️</div>
              <div className="text-sm font-semibold text-white mb-2">Click Any Grid Cell</div>
              <div className="text-xs text-white/40 leading-relaxed">
                Click on any colored block on the map to see its full heat analysis —
                temperature, vegetation index, risk level and interpretation.
              </div>
            </div>
          )}

          {/* Risk distribution (always visible) */}
          <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
            <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">City Risk Distribution</h3>
            <div className="space-y-2">
              {Object.entries(stats?.risk_distribution ?? {}).map(([risk, count]) => (
                <div key={risk}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60 flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full" style={{ background: heatRiskColor(risk) }} />
                      {heatRiskLabel(risk)}
                    </span>
                    <span className="text-white font-medium">{count} grids</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{
                      width: `${(count / (stats?.total_grids ?? 1)) * 100}%`,
                      background: heatRiskColor(risk),
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Temp distribution chart */}
          <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
            <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Temperature Distribution</h3>
            <ResponsiveContainer width="100%" height={130}>
              <BarChart data={distData} barSize={7}>
                <XAxis dataKey="range" tick={false} axisLine={false} />
                <YAxis tick={{ fill: '#ffffff40', fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: '#0d1526', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 11 }}
                  labelFormatter={(l) => `Temp: ${l}`}
                />
                <Bar dataKey="count" fill="#f97316" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <p className="text-xs text-white/30 italic">
        ⚠ LST (Land Surface Temperature) is satellite-derived surface temperature — not the air temperature you feel outside.
        After connecting Google Earth Engine, clicking any cell fetches live Landsat data for that exact location.
      </p>
    </div>
  );
};
