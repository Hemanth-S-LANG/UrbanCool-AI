import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet';
import { Thermometer, AlertCircle, Info } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { fetchTemperatureHeatmap, fetchTemperatureStats } from '../services/api';
import type { GeoJSONCollection, TemperatureStats, AnalysisResult, BBox } from '../types';
import { heatRiskColor, heatRiskLabel, tempColor } from '../utils/colors';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import L from 'leaflet';

function ndviLabel(ndvi: number): string {
  if (ndvi > 0.5) return 'Dense Vegetation';
  if (ndvi > 0.3) return 'Moderate Vegetation';
  if (ndvi > 0.1) return 'Sparse / Thin Vegetation';
  if (ndvi > 0.0) return 'Bare Soil / Dry Grass';
  return 'Built-up / Concrete / Water';
}

function riskInterpretation(risk: string, temp: number): string {
  switch (risk) {
    case 'very_high': return `Extreme UHI zone. Surface at ${temp.toFixed(1)}°C. Dense built-up area with minimal vegetation. Immediate green intervention needed.`;
    case 'high':      return `Significant heat stress at ${temp.toFixed(1)}°C. Priority area for shade trees and green corridors.`;
    case 'moderate':  return `Moderate heat loading at ${temp.toFixed(1)}°C. Mix of built-up and some vegetation.`;
    case 'low':       return `Cool zone at ${temp.toFixed(1)}°C. Likely has tree cover or parks nearby.`;
    default:          return '';
  }
}

interface Props {
  globalResult: AnalysisResult | null;
  globalBBox: BBox | null;
}

export const HeatmapPage: React.FC<Props> = ({ globalResult }) => {
  const [geojson, setGeojson] = useState<GeoJSONCollection | null>(null);
  const [stats, setStats] = useState<TemperatureStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);

  const isGlobal = !!globalResult;
  const areaLabel = globalResult?.area_name ?? 'Bengaluru, Karnataka';
  const mapCenter: [number, number] = globalResult
    ? [(globalResult.bbox.min_lat + globalResult.bbox.max_lat) / 2,
       (globalResult.bbox.min_lon + globalResult.bbox.max_lon) / 2]
    : [12.9716, 77.5946];

  useEffect(() => {
    setSelected(null);
    if (globalResult) {
      setGeojson(globalResult.temperature_layer as unknown as GeoJSONCollection);
      const temps = globalResult.temperature_layer.features
        .map(f => f.properties?.surface_temperature as number).filter(Boolean);
      const avg = temps.reduce((a, b) => a + b, 0) / (temps.length || 1);
      const risk_distribution: Record<string, number> = { low: 0, moderate: 0, high: 0, very_high: 0 };
      globalResult.temperature_layer.features.forEach(f => {
        const r = f.properties?.heat_risk as string;
        if (r) risk_distribution[r] = (risk_distribution[r] ?? 0) + 1;
      });
      setStats({
        analysis_id: 0,
        data_mode: globalResult.data_mode,
        avg_temperature: Math.round(avg * 100) / 100,
        max_temperature: Math.round(Math.max(...temps) * 100) / 100,
        min_temperature: Math.round(Math.min(...temps) * 100) / 100,
        std_deviation: 0,
        risk_distribution,
        temperature_distribution: [],
        total_grids: temps.length,
      });
      setLoading(false);
      return;
    }
    Promise.all([fetchTemperatureHeatmap(1), fetchTemperatureStats(1)])
      .then(([g, s]) => { setGeojson(g); setStats(s); })
      .catch(() => setError('Failed to load temperature data.'))
      .finally(() => setLoading(false));
  }, [globalResult]);

  if (loading) return <div className="p-8"><LoadingSpinner message="Fetching temperature data..." /></div>;
  if (error)   return <div className="p-8"><ErrorBanner message={error} /></div>;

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
    const p = feature.properties ?? {};
    const color = heatRiskColor(p.heat_risk as string);
    layer.bindTooltip(
      `<div style="background:#0d1526;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;color:#fff;font-size:12px;min-width:160px">
        <div style="font-weight:600;margin-bottom:4px">${p.grid_id}</div>
        <div>🌡 ${(p.surface_temperature as number)?.toFixed(1)}°C</div>
        <div>🌿 NDVI: ${p.ndvi}</div>
        <div style="margin-top:4px;color:${color};font-weight:600">${heatRiskLabel(p.heat_risk as string)} Risk</div>
      </div>`,
      { sticky: true, opacity: 1 }
    );
    layer.on('click', () => setSelected(p as Record<string, unknown>));
  };

  const sel = selected;
  const selTemp  = sel ? sel.surface_temperature as number : null;
  const selRisk  = sel ? sel.heat_risk as string : null;
  const selNdvi  = sel ? sel.ndvi as number : null;
  const distData = stats?.temperature_distribution?.slice(0, 20) ?? [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6">      <PageHeader
        title="Urban Heat Island Heatmap"
        subtitle={`Land Surface Temperature (LST) · ${areaLabel}`}
        badge={isGlobal ? `🌍 ${areaLabel}` : 'Bengaluru Default'}
        icon={<Thermometer size={20} />}
      />

      {isGlobal && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-emerald-400">
          <Info size={15} />
          Showing results from your drawn area: <strong>{areaLabel}</strong>.
          Go to Global Analysis to change the area.
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Avg LST',   val: `${stats?.avg_temperature?.toFixed(1)}°C`, color: 'text-amber-400' },
          { label: 'Max LST',   val: `${stats?.max_temperature?.toFixed(1)}°C`, color: 'text-red-400' },
          { label: 'Min LST',   val: `${stats?.min_temperature?.toFixed(1)}°C`, color: 'text-blue-400' },
          { label: 'Hotspots',  val: `${(stats?.risk_distribution?.high ?? 0) + (stats?.risk_distribution?.very_high ?? 0)}`, color: 'text-orange-400' },
        ].map(s => (
          <div key={s.label} className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            <div className="text-xs text-white/40">{s.label}</div>
            <div className={`text-2xl font-bold ${s.color} mt-1`}>{s.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map */}
        <div className="lg:col-span-2  rounded-xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="p-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border)" }}>
            <span className="text-sm font-medium text-white">LST Heatmap · {areaLabel}</span>
            <span className="text-xs text-white/40">🖱 Hover to preview · Click for analysis</span>
          </div>
          <div className="map-container">
            <MapContainer center={mapCenter} zoom={11} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
              {geojson && (
                <GeoJSON
                  key={`heatmap-${areaLabel}-${selected?.grid_id ?? 'none'}`}
                  data={geojson as GeoJSON.FeatureCollection}
                  style={styleFeature}
                  onEachFeature={onEach}
                />
              )}
            </MapContainer>
          </div>
          <div className="p-3 flex items-center gap-4 flex-wrap border-t border-white/5">
            {[['Low <32°C','#6ee7b7'],['Moderate 32-36°C','#fde047'],['High 36-40°C','#f97316'],['Very High >40°C','#dc2626']].map(([l,c]) => (
              <div key={l} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-sm" style={{ background: c }} />
                <span className="text-xs text-white/50">{l}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {sel && selTemp !== null && selRisk !== null && selNdvi !== null ? (
            <>
              <div className="rounded-xl p-4 border" style={{
                background: heatRiskColor(selRisk) + '15',
                borderColor: heatRiskColor(selRisk) + '40',
              }}>
                <div className="flex items-center gap-2 mb-1">
                  <AlertCircle size={16} style={{ color: heatRiskColor(selRisk) }} />
                  <span className="text-sm font-bold text-white">{sel.grid_id as string}</span>
                </div>
                <div className="text-xs font-semibold mb-3" style={{ color: heatRiskColor(selRisk) }}>
                  {heatRiskLabel(selRisk)} Heat Risk Zone
                </div>
                <div className="text-xs text-white/50 leading-relaxed">{riskInterpretation(selRisk, selTemp)}</div>
              </div>

              <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                <div className="text-xs font-semibold text-white/60 mb-3 uppercase tracking-wide">Surface Measurements</div>
                <div className="mb-4">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/50 flex items-center gap-1"><Thermometer size={12}/> Land Surface Temp</span>
                    <span className="font-bold text-white">{selTemp.toFixed(2)}°C</span>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden" style={{ background: "rgba(128,128,128,0.15)" }}>
                    <div className="h-full rounded-full" style={{
                      width: `${Math.min(100, ((selTemp - 26) / 20) * 100)}%`,
                      background: `linear-gradient(to right,#6ee7b7,${tempColor(selTemp)})`,
                    }} />
                  </div>
                  <div className="flex justify-between text-xs text-white/20 mt-0.5"><span>26°C</span><span>46°C</span></div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/50">NDVI</span>
                    <span className="font-bold text-white">{selNdvi.toFixed(3)}</span>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden" style={{ background: "rgba(128,128,128,0.15)" }}>
                    <div className="h-full rounded-full" style={{
                      width: `${Math.min(100, Math.max(0, (selNdvi + 0.15) / 0.9 * 100))}%`,
                      background: selNdvi > 0.3 ? '#16a34a' : selNdvi > 0.1 ? '#86efac' : '#6b7280',
                    }} />
                  </div>
                  <div className="text-xs text-white/40 mt-1">{ndviLabel(selNdvi)}</div>
                </div>
              </div>

              <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                <div className="text-xs font-semibold text-white/60 mb-3 uppercase tracking-wide">Grid Details</div>
                {[
                  ['Coordinates', `${(sel.latitude as number).toFixed(4)}°N, ${(sel.longitude as number).toFixed(4)}°E`],
                  ['Surface Temp', `${selTemp.toFixed(2)}°C`],
                  ['Heat Risk', heatRiskLabel(selRisk)],
                  ['NDVI', `${selNdvi.toFixed(3)}`],
                  ['Vegetation', ndviLabel(selNdvi)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between text-xs py-1 border-b border-white/5 last:border-0">
                    <span className="text-white/40">{k}</span>
                    <span className="text-white font-medium text-right max-w-[55%]">{v}</span>
                  </div>
                ))}
              </div>

              <div className={`rounded-xl p-3 border text-xs leading-relaxed ${
                selRisk === 'very_high' || selRisk === 'high'
                  ? 'bg-red-500/5 border-red-500/20 text-red-300/70'
                  : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-300/70'
              }`}>
                {selRisk === 'very_high' || selRisk === 'high'
                  ? '🌳 This area is a candidate for tree plantation. See Green Space Score page.'
                  : '✅ Acceptable heat levels. Maintain existing vegetation.'}
              </div>
            </>
          ) : (
            <div className=" rounded-xl p-6 text-center" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <div className="text-3xl mb-3">🗺️</div>
              <div className="text-sm font-semibold text-white mb-2">Click Any Grid Cell</div>
              <div className="text-xs text-white/40 leading-relaxed">
                Click any coloured block to see its full heat analysis.
              </div>
            </div>
          )}

          <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">City Risk Distribution</h3>
            <div className="space-y-2">
              {Object.entries(stats?.risk_distribution ?? {}).map(([risk, count]) => (
                <div key={risk}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/60 flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full" style={{ background: heatRiskColor(risk) }} />
                      {heatRiskLabel(risk)}
                    </span>
                    <span className="text-white font-medium">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(128,128,128,0.15)" }}>
                    <div className="h-full rounded-full" style={{
                      width: `${(count / (stats?.total_grids ?? 1)) * 100}%`,
                      background: heatRiskColor(risk),
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {distData.length > 0 && (
            <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
              <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Temperature Distribution</h3>
              <ResponsiveContainer width="100%" height={130}>
                <BarChart data={distData} barSize={7}>
                  <XAxis dataKey="range" tick={false} axisLine={false} />
                  <YAxis tick={{ fill: "var(--text-muted)", fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 11 }} />
                  <Bar dataKey="count" fill="#f97316" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-white/30 italic">
        ⚠ LST (Land Surface Temperature) is satellite-derived surface temperature — not air temperature.
        {isGlobal ? ' Data from your drawn area via Google Earth Engine.' : ' Default Bengaluru data via Google Earth Engine.'}
      </p>
    </div>
  );
};




