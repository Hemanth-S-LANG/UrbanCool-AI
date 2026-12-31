import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { Sparkles, TreePine, Info, Brain, Loader, Key } from 'lucide-react';
import { fetchRecommendations, fetchGeminiCellRecommendations, validateGroqKey } from '../services/api';

const GROQ_KEY_STORAGE = 'urbanheat-groq-key';
import type { GeoJSONCollection, GeoJSONFeature, AnalysisResult } from '../types';
import { priorityColor } from '../utils/colors';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

interface Props { globalResult: AnalysisResult | null }

export const RecommendationsPage: React.FC<Props> = ({ globalResult }) => {
  const [data, setData] = useState<GeoJSONCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [aiRecs, setAiRecs] = useState<Record<string, Record<string, unknown>>>({});
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [expandedRec, setExpandedRec] = useState<string | null>(null);

  // Read Groq key from localStorage (set on Global Analysis page)
  const groqKey = localStorage.getItem(GROQ_KEY_STORAGE) ?? '';

  const isGlobal = !!globalResult;
  const areaLabel = globalResult?.area_name ?? 'Bengaluru, Karnataka';
  const mapCenter: [number, number] = globalResult
    ? [(globalResult.bbox.min_lat + globalResult.bbox.max_lat) / 2,
       (globalResult.bbox.min_lon + globalResult.bbox.max_lon) / 2]
    : [12.9716, 77.5946];

  useEffect(() => {
    if (groqKey) {
      validateGroqKey(groqKey).then(r => setAiAvailable(r.valid)).catch(() => {});
    }
  }, [groqKey]);

  useEffect(() => {
    if (globalResult) {
      setData(globalResult.recommendations as unknown as GeoJSONCollection);
      setLoading(false);
      return;
    }
    fetchRecommendations(1)
      .then(setData)
      .catch(() => setError('Failed to load recommendations.'))
      .finally(() => setLoading(false));
  }, [globalResult]);

  if (loading) return <div className="p-8"><LoadingSpinner message="Computing recommendations..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;

  const features = data?.features ?? [];
  const filtered = filter === 'all' ? features : features.filter(f => f.properties.priority_level === filter);
  const topRecs = filtered.slice(0, 10);
  const dist = data?.priority_distribution ?? {};

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6">
      <PageHeader
        title="AI Recommendations"
        subtitle={`Green space priority locations · ${areaLabel} · Powered by Groq AI`}
        badge={isGlobal ? `🌍 ${areaLabel}` : 'Bengaluru Default'}
        icon={<Sparkles size={20} />}
      />

      {isGlobal && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-emerald-400">
          <Info size={15} />
          Showing recommendations for your drawn area: <strong>{areaLabel}</strong>.
        </div>
      )}

      {/* AI button — only shows if Groq key is active */}
      {features.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap">
          {aiAvailable ? (
            <>
              <button
                onClick={async () => {
                  setAiLoading(true);
                  const topCells = features.slice(0, 5).map((f: GeoJSONFeature) => {
                    const p = f.properties;
                    return {
                      grid_id: p.grid_id as string,
                      lat: p.latitude as number,
                      lon: p.longitude as number,
                      surface_temp: (p.surface_temperature as number) ?? 0,
                      ndvi: (p.ndvi as number) ?? 0,
                      ndbi: 0, ndwi: 0,
                      land_cover: (p.land_cover as string) ?? 'bare',
                      suitability_score: (p.suitability_score as number) ?? 50,
                    };
                  });
                  try {
                    const result = await fetchGeminiCellRecommendations({
                      area_name: areaLabel,
                      season_label: (globalResult as AnalysisResult & { season_label?: string })?.season_label ?? 'Summer 2024',
                      cells: topCells,
                      api_key: groqKey,
                    });
                    const map: Record<string, Record<string, unknown>> = {};
                    result.recommendations.forEach((r: Record<string, unknown>) => {
                      if (r.grid_id && !r.fallback) {
                        map[r.grid_id as string] = r.gemini_recommendation as Record<string, unknown>;
                      }
                    });
                    setAiRecs(map);
                  } catch { /* fail silently */ }
                  finally { setAiLoading(false); }
                }}
                disabled={aiLoading}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-purple-500/20 border border-purple-500/40 text-purple-400 hover:bg-purple-500/30 transition-all disabled:opacity-50"
              >
                {aiLoading
                  ? <><Loader size={15} className="animate-spin" /> Generating...</>
                  : <><Brain size={15} /> Get AI Recommendations (Top 5)</>}
              </button>
              {Object.keys(aiRecs).length > 0 && (
                <span className="text-xs text-purple-400 flex items-center gap-1">
                  <Brain size={12} /> AI ready for {Object.keys(aiRecs).length} locations
                </span>
              )}
            </>
          ) : (
            <div className="text-xs rounded-lg px-3 py-2 flex items-center gap-2"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
              <Key size={12} />
              Add a free Groq key on the Global Analysis page to enable AI recommendations.
            </div>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Critical', count: dist.critical ?? 0, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
          { label: 'High Priority', count: dist.high ?? 0, color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' },
          { label: 'Moderate', count: dist.moderate ?? 0, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
          { label: 'Low Priority', count: dist.low ?? 0, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} border rounded-xl p-4`}>
            <div className={`text-3xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-xs text-white/50 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map */}
        <div className="lg:col-span-2  rounded-xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="p-3 flex items-center gap-3" style={{ borderBottom: "1px solid var(--border)" }}>
            <span className="text-sm font-medium text-white">Recommendation Map</span>
            <div className="flex gap-2 ml-auto">
              {['all', 'critical', 'high', 'moderate'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`text-xs px-2.5 py-1 rounded-lg capitalize transition-all ${filter === f ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-white/40 hover:text-white hover:bg-white/5'}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="map-container-sm">
            <MapContainer center={mapCenter} zoom={11} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
              {filtered.map((f: GeoJSONFeature, i: number) => {
                const coords = f.geometry.coordinates as number[];
                const p = f.properties;
                const color = priorityColor(p.priority_level as string);
                return (
                  <CircleMarker key={i} center={[coords[1], coords[0]]}
                    radius={6} fillColor={color} color={color} fillOpacity={0.8} weight={1}>
                    <Popup>
                      <div style={{ background: '#0d1526', color: '#fff', borderRadius: 8, padding: 10, minWidth: 220 }}>
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>
                          {(p.location_name as string) ?? (p.grid_id as string)}
                        </div>
                        <div style={{ fontSize: 11, color: '#10b981', marginBottom: 4 }}>
                          Score: {p.suitability_score as number}/100 · {p.priority_level as string} priority
                        </div>
                        {p.land_cover !== undefined && (
                          <div style={{ fontSize: 11, color: '#ffffff50', marginBottom: 4 }}>
                            Land cover: {p.land_cover as string}
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: '#ffffff80', lineHeight: 1.5, marginBottom: 4 }}>
                          {p.recommendation as string}
                        </div>
                        <div style={{ fontSize: 10, color: '#ffffff45', lineHeight: 1.4, fontStyle: 'italic' }}>
                          {p.explanation as string}
                        </div>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
          <div className="p-3 flex items-center gap-4">
            {['critical', 'high', 'moderate', 'low'].map(p => (
              <div key={p} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: priorityColor(p) }} />
                <span className="text-xs text-white/50 capitalize">{p}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top recommendations list */}
        <div className=" rounded-xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="p-4 border-b border-white/10">
            <h3 className="text-sm font-semibold text-white">Top Recommendations</h3>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: 520 }}>
            {topRecs.map((f: GeoJSONFeature, i: number) => {
              const p = f.properties;
              const color = priorityColor(p.priority_level as string);
              return (
                <div key={i} className="p-4 hover:bg-white/2 transition-all" style={{ borderBottom: "1px solid var(--border)" }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <TreePine size={14} style={{ color }} />
                      <span className="text-xs font-semibold text-white">
                        {(p.location_name as string) ?? (p.grid_id as string)}
                      </span>
                    </div>
                    <span className="text-sm font-bold" style={{ color }}>{p.suitability_score as number}/100</span>
                  </div>
                  <div className="text-xs capitalize mb-1 font-medium" style={{ color }}>{p.priority_level as string} Priority</div>
                  {p.land_cover !== undefined && (
                    <div className="text-xs text-white/30 mb-2">
                      Land: {p.land_cover as string}
                    </div>
                  )}
                  {/* Show Groq AI recommendation if available, else show scoring-based */}
                  {aiRecs[p.grid_id as string] ? (
                    <div className="mt-2 bg-purple-500/10 border border-purple-500/20 rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs text-purple-400 font-semibold">
                        <Brain size={11} /> Groq AI Recommendation
                      </div>
                      <div className="text-xs text-white/70 leading-relaxed font-medium">
                        {aiRecs[p.grid_id as string].recommendation as string}
                      </div>
                      <div className="text-xs text-white/50 leading-relaxed">
                        {aiRecs[p.grid_id as string].explanation as string}
                      </div>
                      {Array.isArray(aiRecs[p.grid_id as string].interventions) && (
                        <ul className="text-xs text-white/40 space-y-0.5 mt-1">
                          {(aiRecs[p.grid_id as string].interventions as string[]).map((item, j) => (
                            <li key={j} className="flex items-start gap-1.5">
                              <span className="text-purple-400 mt-0.5">•</span>{item}
                            </li>
                          ))}
                        </ul>
                      )}
                      {aiRecs[p.grid_id as string]?.expected_benefit !== undefined && (
                        <div className="text-xs text-emerald-400/70 italic">
                          Expected: {String(aiRecs[p.grid_id as string].expected_benefit)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="text-xs text-white/50 leading-relaxed mb-2">{p.recommendation as string}</div>
                      <div className="text-xs text-white/35 leading-relaxed mb-2 italic">{p.explanation as string}</div>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-1 text-xs mt-2">
                    <span className="text-white/30">Heat: <span className="text-white/60">{p.heat_score as number}</span></span>
                    <span className="text-white/30">Veg Def: <span className="text-white/60">{p.vegetation_deficiency as number}</span></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 text-xs text-amber-200/60 leading-relaxed">
        ⚠ Suitability scores are computed from satellite-measured LST, NDVI, land cover and accessibility.
        AI recommendations are generated by Groq (openai/gpt-oss-120b) based on the actual satellite measurements for each location.
        Scores and recommendations do not represent verified land availability, ownership, or guaranteed cooling outcomes.
        Scoring weights: Heat 35% · Vegetation Deficiency 25% · Open Land 25% · Accessibility 15%.
      </div>
    </div>
  );
};





