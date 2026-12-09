import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import {
  Globe, Thermometer, Leaf, Map as MapIcon, Sparkles,
  AlertTriangle, Loader, Info, MousePointer, Square, Trash2,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import axios from 'axios';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

interface BBox { min_lat: number; max_lat: number; min_lon: number; max_lon: number }

interface AnalysisResult {
  data_mode: string;
  area_name: string;
  bbox: BBox;
  statistics: {
    total_grids: number;
    avg_temperature: number;
    max_temperature: number;
    min_temperature: number;
    avg_ndvi: number;
    risk_distribution: Record<string, number>;
    hotspot_count: number;
    land_cover_distribution: Record<string, number>;
    recommendation_count: number;
  };
  temperature_layer: GeoJSON.FeatureCollection;
  vegetation_layer: GeoJSON.FeatureCollection;
  landcover_layer: GeoJSON.FeatureCollection;
  recommendations: GeoJSON.FeatureCollection & {
    note: string;
    methodology: Record<string, unknown>;
  };
}

const HEAT_COLORS: Record<string, string> = {
  low: '#6ee7b7', moderate: '#fde047', high: '#f97316', very_high: '#dc2626',
};
const LC_COLORS: Record<string, string> = {
  trees: '#166534', grass: '#86efac', built: '#6b7280',
  bare: '#d97706', water: '#1d4ed8', shrub: '#16a34a', crops: '#a3e635',
};
const PRIORITY_COLORS: Record<string, string> = {
  'Critical Priority': '#dc2626', 'High Priority': '#ea580c',
  'Moderate Priority': '#ca8a04', 'Low Priority': '#16a34a',
};

type Layer = 'temperature' | 'vegetation' | 'landcover';
type DrawMode = 'idle' | 'drawing';

// ─── Custom rectangle draw handler ───────────────────────────────────────────
interface RectDrawProps {
  mode: DrawMode;
  onCommit: (bbox: BBox) => void;
  onCancel: () => void;
}

// ─── Draw component: attaches raw DOM listeners directly to map container ─────
// Uses mousedown → mousemove → mouseup on the native DOM element.
// Map drag is disabled while drawing so there is zero conflict.
interface RectDrawProps {
  mode: DrawMode;
  onCommit: (bbox: BBox) => void;
  onCancel: () => void;
}

const RectDrawHandler: React.FC<RectDrawProps> = ({ mode, onCommit, onCancel }) => {
  const map = useMapEvents({}); // just to get the map instance
  const rectRef = useRef<L.Rectangle | null>(null);
  const startLatLngRef = useRef<L.LatLng | null>(null);
  const activeRef = useRef(false); // true while mouse is held down

  useEffect(() => {
    const container = map.getContainer();

    if (mode !== 'drawing') {
      // Re-enable everything and clean up
      map.dragging.enable();
      map.doubleClickZoom.enable();
      map.scrollWheelZoom.enable();
      container.style.cursor = '';
      if (rectRef.current) { map.removeLayer(rectRef.current); rectRef.current = null; }
      startLatLngRef.current = null;
      activeRef.current = false;
      return;
    }

    // Disable map interactions so they don't compete
    map.dragging.disable();
    map.doubleClickZoom.disable();
    container.style.cursor = 'crosshair';

    function onMouseDown(e: MouseEvent) {
      // left button only
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      // Convert pixel position to map latlng
      const rect = container.getBoundingClientRect();
      const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
      startLatLngRef.current = map.containerPointToLatLng(point);
      activeRef.current = true;

      // Create the initial zero-size rectangle
      if (rectRef.current) map.removeLayer(rectRef.current);
      rectRef.current = L.rectangle(
        [startLatLngRef.current, startLatLngRef.current],
        { color: '#10b981', weight: 2, fillOpacity: 0.15, dashArray: '6 4' }
      ).addTo(map);
    }

    function onMouseMove(e: MouseEvent) {
      if (!activeRef.current || !startLatLngRef.current || !rectRef.current) return;
      e.preventDefault();

      const rect = container.getBoundingClientRect();
      const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
      const current = map.containerPointToLatLng(point);
      const s = startLatLngRef.current;

      rectRef.current.setBounds([
        [Math.min(s.lat, current.lat), Math.min(s.lng, current.lng)],
        [Math.max(s.lat, current.lat), Math.max(s.lng, current.lng)],
      ]);
    }

    function onMouseUp(e: MouseEvent) {
      if (!activeRef.current || !startLatLngRef.current) return;
      e.preventDefault();

      const rect = container.getBoundingClientRect();
      const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
      const end = map.containerPointToLatLng(point);
      const s = startLatLngRef.current;

      activeRef.current = false;
      startLatLngRef.current = null;

      const min_lat = Math.min(s.lat, end.lat);
      const max_lat = Math.max(s.lat, end.lat);
      const min_lon = Math.min(s.lng, end.lng);
      const max_lon = Math.max(s.lng, end.lng);

      // Keep the drawn rectangle visible
      if (rectRef.current) {
        rectRef.current.setStyle({ dashArray: '', fillOpacity: 0.1 });
      }

      const latSpan = max_lat - min_lat;
      const lonSpan = max_lon - min_lon;

      if (latSpan < 0.02 || lonSpan < 0.02) {
        if (rectRef.current) { map.removeLayer(rectRef.current); rectRef.current = null; }
        onCancel();
        return;
      }

      onCommit({ min_lat, max_lat, min_lon, max_lon });
    }

    // Attach to native DOM — capture phase so we get it before Leaflet
    container.addEventListener('mousedown', onMouseDown, true);
    container.addEventListener('mousemove', onMouseMove, true);
    container.addEventListener('mouseup', onMouseUp, true);

    return () => {
      container.removeEventListener('mousedown', onMouseDown, true);
      container.removeEventListener('mousemove', onMouseMove, true);
      container.removeEventListener('mouseup', onMouseUp, true);
    };
  }, [mode, map, onCommit, onCancel]);

  return null; // No React-rendered elements — Leaflet layer is added imperatively
};



// ─── Main page ────────────────────────────────────────────────────────────────
export const GlobalAnalysisPage: React.FC = () => {
  const [drawMode, setDrawMode] = useState<DrawMode>('idle');
  const [bbox, setBBox] = useState<BBox | null>(null);
  const [areaName, setAreaName] = useState('');
  const [startDate, setStartDate] = useState('2024-01-01');
  const [endDate, setEndDate] = useState('2024-12-31');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState('');
  const [sizeError, setSizeError] = useState('');
  const [activeLayer, setActiveLayer] = useState<Layer>('temperature');
  const [selectedCell, setSelectedCell] = useState<Record<string, unknown> | null>(null);
  const [selectedRec, setSelectedRec] = useState<Record<string, unknown> | null>(null);

  const startDrawing = () => {
    setBBox(null);
    setResult(null);
    setError('');
    setSizeError('');
    setSelectedCell(null);
    setDrawMode('drawing');
  };

  const clearArea = () => {
    setBBox(null);
    setResult(null);
    setError('');
    setSizeError('');
    setDrawMode('idle');
  };

  const handleCommit = useCallback((b: BBox) => {
    const latSpan = b.max_lat - b.min_lat;
    const lonSpan = b.max_lon - b.min_lon;
    if (latSpan < 0.02 || lonSpan < 0.02) {
      setSizeError('Area too small. Draw a bigger rectangle — at least a city district (~5 km × 5 km). Hold and drag further before releasing.');
      setDrawMode('idle');
      return;
    }
    if (latSpan > 5 || lonSpan > 5) {
      setSizeError('Area too large (max ~500 km × 500 km). Zoom in and draw a smaller area.');
      setDrawMode('idle');
      return;
    }
    setSizeError('');
    setBBox(b);
    setDrawMode('idle');
  }, []);

  const handleCancel = useCallback(() => {
    setSizeError('Area too small — hold the mouse button and drag further before releasing.');
    setDrawMode('idle');
  }, []);

  const runAnalysis = async () => {
    if (!bbox) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await axios.post(`${BASE}/api/analyze/area`, {
        ...bbox,
        start_date: startDate,
        end_date: endDate,
        grid_size: 15,
        area_name: areaName || 'Custom Area',
      }, { timeout: 180000 });
      setResult(res.data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error ?? 'Analysis failed. Try a different area or date range.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // ── Styles ──
  const tempStyle = (f: GeoJSON.Feature | undefined) => ({
    fillColor: (f?.properties?.color as string) ?? '#aaa',
    fillOpacity: 0.72, color: 'rgba(255,255,255,0.08)', weight: 0.5,
  });
  const vegStyle = (f: GeoJSON.Feature | undefined) => {
    const n = f?.properties?.ndvi as number ?? 0;
    const c = n > 0.5 ? '#166534' : n > 0.3 ? '#16a34a' : n > 0.1 ? '#86efac' : n > 0 ? '#fef08a' : '#6b7280';
    return { fillColor: c, fillOpacity: 0.75, color: 'rgba(255,255,255,0.08)', weight: 0.5 };
  };
  const lcStyle = (f: GeoJSON.Feature | undefined) => ({
    fillColor: (f?.properties?.color as string) ?? '#aaa',
    fillOpacity: 0.80, color: 'rgba(255,255,255,0.08)', weight: 0.5,
  });

  const onEachTemp = (feature: GeoJSON.Feature, layer: L.Layer) => {
    const p = feature.properties ?? {};
    layer.bindTooltip(
      `<div style="background:#0d1526;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;color:#fff;font-size:12px;min-width:160px">
        <b>${p.grid_id}</b><br/>
        🌡 ${(p.surface_temperature as number)?.toFixed(1)}°C &nbsp; 🌿 NDVI: ${p.ndvi}<br/>
        <span style="color:${p.color};font-weight:600">${(p.heat_risk as string)?.replace('_', ' ').toUpperCase()} RISK</span>
      </div>`,
      { sticky: true, opacity: 1 }
    );
    layer.on('click', () => setSelectedCell(p as Record<string, unknown>));
  };

  const riskBarData = result
    ? Object.entries(result.statistics.risk_distribution).map(([k, v]) => ({
        name: k.replace('_', ' '), value: v, color: HEAT_COLORS[k],
      }))
    : [];

  const lcBarData = result
    ? Object.entries(result.statistics.land_cover_distribution)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => ({ name: k, value: v, color: LC_COLORS[k] ?? '#aaa' }))
    : [];

  const bboxBounds: [[number, number], [number, number]] | null = bbox
    ? [[bbox.min_lat, bbox.min_lon], [bbox.max_lat, bbox.max_lon]]
    : null;

  const dataModeBadge = result?.data_mode === 'live'
    ? '🛰 Live GEE Data'
    : result?.data_mode === 'synthetic_fallback'
    ? '⚠ Synthetic Fallback'
    : undefined;

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Global Heat Analysis"
        subtitle="Draw any area on Earth — get real satellite heat analysis instantly"
        icon={<Globe size={20} />}
        badge={dataModeBadge}
      />

      {/* How to use */}
      {!bbox && !result && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex items-start gap-3">
          <Info size={18} className="text-blue-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-blue-400 mb-1">How to use</div>
            <div className="text-xs text-white/60 leading-relaxed">
              1. Click <strong className="text-white">Draw Rectangle</strong> below.<br/>
              2. <strong className="text-white">Click and hold</strong> anywhere on the map — map panning is locked while drawing.<br/>
              3. <strong className="text-white">Drag</strong> to cover your city or area.<br/>
              4. <strong className="text-white">Release</strong> to confirm. Then click <strong className="text-white">Run Analysis</strong>.
            </div>
          </div>
        </div>
      )}

      {/* Size guidance cards */}
      {!result && !bbox && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              label: '✅ Ideal size',
              desc: 'City district · 5–50 km',
              example: 'Koramangala, Bandra, a borough in London',
              color: 'border-emerald-500/20 bg-emerald-500/5',
              lc: 'text-emerald-400',
            },
            {
              label: '✅ Also works',
              desc: 'Full metro city · 50–300 km',
              example: 'All of Bengaluru, Greater Tokyo, Greater Paris',
              color: 'border-blue-500/20 bg-blue-500/5',
              lc: 'text-blue-400',
            },
            {
              label: '❌ Too small — rejected',
              desc: 'Street / locality · < 2 km',
              example: 'One street, one park, a single building — not enough satellite pixels',
              color: 'border-red-500/20 bg-red-500/5',
              lc: 'text-red-400',
            },
          ].map(g => (
            <div key={g.label} className={`border rounded-xl p-4 ${g.color}`}>
              <div className={`text-xs font-semibold mb-1 ${g.lc}`}>{g.label}</div>
              <div className="text-sm font-bold text-white mb-1">{g.desc}</div>
              <div className="text-xs text-white/40 leading-relaxed">{g.example}</div>
            </div>
          ))}
        </div>
      )}

      {/* Controls row */}
      <div className="flex flex-wrap items-end gap-4">
        {/* Draw / Clear buttons */}
        <div className="flex items-center gap-2">
          <button onClick={startDrawing} disabled={drawMode === 'drawing' || loading}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${
              drawMode === 'drawing'
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 cursor-default animate-pulse'
                : loading
                ? 'border-white/5 text-white/20 cursor-not-allowed'
                : 'border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10'
            }`}>
            {drawMode === 'drawing'
              ? <><MousePointer size={15} className="animate-bounce" /> Click &amp; drag on map...</>
              : <><Square size={15} /> Draw Rectangle</>}
          </button>

          {(bbox || drawMode === 'drawing') && (
            <button onClick={clearArea}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all">
              <Trash2 size={15} /> Clear
            </button>
          )}
        </div>

        <div>
          <label className="text-xs text-white/40 block mb-1">Area Name (optional)</label>
          <input value={areaName} onChange={e => setAreaName(e.target.value)}
            placeholder="e.g. Mumbai, Tokyo, Chicago..."
            className="bg-[#0d1526] border border-white/10 text-white text-sm rounded-lg px-3 py-2 w-48 focus:outline-none focus:border-emerald-500/50" />
        </div>
        <div>
          <label className="text-xs text-white/40 block mb-1">Start Date</label>
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
            className="bg-[#0d1526] border border-white/10 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50" />
        </div>
        <div>
          <label className="text-xs text-white/40 block mb-1">End Date</label>
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
            className="bg-[#0d1526] border border-white/10 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500/50" />
        </div>
        <button onClick={runAnalysis} disabled={!bbox || loading}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
            bbox && !loading
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
              : 'bg-white/5 text-white/30 cursor-not-allowed'
          }`}>
          {loading
            ? <><Loader size={16} className="animate-spin" /> Analysing...</>
            : <><Globe size={16} /> Run Analysis</>}
        </button>

        {bbox && (
          <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
            ✓ Area selected · {(bbox.max_lat - bbox.min_lat).toFixed(2)}° lat × {(bbox.max_lon - bbox.min_lon).toFixed(2)}° lon
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {sizeError && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-amber-400 mb-1">Redraw needed</div>
            <div className="text-xs text-white/60 leading-relaxed">{sizeError}</div>
          </div>
        </div>
      )}

      {/* Stats row */}
      {result && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Avg LST', val: `${result.statistics.avg_temperature}°C`, color: 'text-amber-400' },
            { label: 'Max LST', val: `${result.statistics.max_temperature}°C`, color: 'text-red-400' },
            { label: 'Min LST', val: `${result.statistics.min_temperature}°C`, color: 'text-blue-400' },
            { label: 'Avg NDVI', val: `${result.statistics.avg_ndvi}`, color: 'text-emerald-400' },
            { label: 'Hotspots', val: `${result.statistics.hotspot_count}`, color: 'text-orange-400' },
            { label: 'Green Sites', val: `${result.statistics.recommendation_count}`, color: 'text-emerald-400' },
          ].map(s => (
            <div key={s.label} className="bg-[#0d1526] border border-white/10 rounded-xl p-3 text-center">
              <div className="text-xs text-white/40">{s.label}</div>
              <div className={`text-lg font-bold ${s.color} mt-1`}>{s.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Map + right panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0d1526] border border-white/10 rounded-xl overflow-hidden">
          {result && (
            <div className="p-3 border-b border-white/10 flex items-center gap-2">
              {([
                { id: 'temperature' as Layer, label: 'Temperature', icon: <Thermometer size={12} /> },
                { id: 'vegetation' as Layer,  label: 'Vegetation',  icon: <Leaf size={12} /> },
                { id: 'landcover' as Layer,   label: 'Land Cover',  icon: <MapIcon size={12} /> },
              ]).map(l => (
                <button key={l.id} onClick={() => setActiveLayer(l.id)}
                  className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all ${
                    activeLayer === l.id
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'text-white/40 hover:text-white hover:bg-white/5'
                  }`}>
                  {l.icon}{l.label}
                </button>
              ))}
              <span className="ml-auto text-xs text-white/30">Click cell for details</span>
            </div>
          )}

          <div style={{ height: 500, position: 'relative' }}>
            {/* Drawing mode overlay hint */}
            {drawMode === 'drawing' && (
              <div style={{
                position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
                zIndex: 1000, background: 'rgba(16,185,129,0.9)', color: 'white',
                padding: '6px 16px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                pointerEvents: 'none', whiteSpace: 'nowrap',
              }}>
                ✦ Click and hold · Drag · Release to finish
              </div>
            )}
            <MapContainer center={[20, 0]} zoom={2} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />

              {/* Custom draw handler — raw DOM events, no library */}
              <RectDrawHandler mode={drawMode} onCommit={handleCommit} onCancel={handleCancel} />

              {/* Analysis layers */}
              {result && activeLayer === 'temperature' && (
                <GeoJSON key="temp" data={result.temperature_layer} style={tempStyle} onEachFeature={onEachTemp} />
              )}
              {result && activeLayer === 'vegetation' && (
                <GeoJSON key="veg" data={result.vegetation_layer} style={vegStyle} />
              )}
              {result && activeLayer === 'landcover' && (
                <GeoJSON key="lc" data={result.landcover_layer} style={lcStyle} />
              )}
            </MapContainer>
          </div>

          {/* Legend */}
          <div className="p-3 border-t border-white/5 min-h-[40px]">
            {(!result || activeLayer === 'temperature') && (
              <div className="flex flex-wrap gap-3">
                {[['Low <32°C','#6ee7b7'],['Moderate 32–36°C','#fde047'],
                  ['High 36–40°C','#f97316'],['Very High >40°C','#dc2626']].map(([l,c]) => (
                  <div key={l} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{ background: c }} />
                    <span className="text-xs text-white/50">{l}</span>
                  </div>
                ))}
              </div>
            )}
            {result && activeLayer === 'vegetation' && (
              <div className="flex flex-wrap gap-3">
                {[['Dense >0.5','#166534'],['Moderate 0.3–0.5','#16a34a'],
                  ['Sparse 0.1–0.3','#86efac'],['Built-up <0.1','#6b7280']].map(([l,c]) => (
                  <div key={l} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{ background: c }} />
                    <span className="text-xs text-white/50">{l}</span>
                  </div>
                ))}
              </div>
            )}
            {result && activeLayer === 'landcover' && (
              <div className="flex flex-wrap gap-3">
                {Object.entries(LC_COLORS).map(([k, c]) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{ background: c }} />
                    <span className="text-xs text-white/50 capitalize">{k}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right panel */}
        <div className="space-y-4 overflow-y-auto" style={{ maxHeight: 600 }}>
          {selectedCell ? (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide">Selected Cell</div>
              <div className="p-2 rounded-lg text-xs text-center font-bold"
                style={{
                  background: (HEAT_COLORS[selectedCell.heat_risk as string] ?? '#aaa') + '20',
                  color: HEAT_COLORS[selectedCell.heat_risk as string] ?? '#aaa',
                }}>
                {(selectedCell.heat_risk as string)?.replace('_', ' ').toUpperCase()} RISK
              </div>
              {[
                ['Latitude', `${selectedCell.latitude}°`],
                ['Longitude', `${selectedCell.longitude}°`],
                ['Surface Temp', `${(selectedCell.surface_temperature as number)?.toFixed(2)}°C`],
                ['NDVI', `${selectedCell.ndvi}`],
                ['Source', selectedCell.data_source as string],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-xs border-b border-white/5 py-1">
                  <span className="text-white/40">{k}</span>
                  <span className="text-white font-medium">{v}</span>
                </div>
              ))}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-white/40">Temperature</span>
                  <span className="text-white">{(selectedCell.surface_temperature as number)?.toFixed(1)}°C</span>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{
                    width: `${Math.min(100, Math.max(0, ((selectedCell.surface_temperature as number) - 20) / 30 * 100))}%`,
                    background: `linear-gradient(to right,#6ee7b7,${HEAT_COLORS[selectedCell.heat_risk as string] ?? '#f97316'})`,
                  }} />
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-6 text-center">
              <div className="text-3xl mb-3">🌍</div>
              <div className="text-sm font-semibold text-white mb-2">
                {drawMode === 'drawing' ? 'Double-click on map to start' : 'Click "Draw Rectangle" to begin'}
              </div>
              <div className="text-xs text-white/40 leading-relaxed">
                {drawMode === 'drawing'
                  ? '1. Double-click to set the start corner\n2. Move your mouse — rectangle previews live\n3. Release mouse button to confirm'
                  : 'Works for any city, any country. Tokyo, Lagos, São Paulo — worldwide coverage.'
                }
              </div>
            </div>
          )}

          {result && (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Heat Risk</div>
              <ResponsiveContainer width="100%" height={130}>
                <BarChart data={riskBarData} barSize={28}>
                  <XAxis dataKey="name" tick={{ fill: '#ffffff60', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#ffffff40', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: '#0d1526', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#fff', fontSize: 11 }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {riskBarData.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {result && lcBarData.length > 0 && (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Land Cover</div>
              <div className="space-y-1.5">
                {lcBarData.map(d => (
                  <div key={d.name}>
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className="text-white/60 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-sm inline-block" style={{ background: d.color }} />
                        {d.name}
                      </span>
                      <span className="text-white">{d.value}</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: `${(d.value / (result?.statistics.total_grids ?? 1)) * 100}%`,
                        background: d.color,
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Green Space Suitability */}
      {result && result.recommendations.features.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-center text-emerald-400">
              <Sparkles size={16} />
            </div>
            <div>
              <div className="text-base font-bold text-white">Green Space Suitability Assessment</div>
              <div className="text-xs text-white/40">
                Weighted spatial scoring from satellite-measured LST, NDVI and land cover · Not AI prediction
              </div>
            </div>
          </div>

          <div className="bg-white/3 border border-white/10 rounded-xl p-4 text-xs text-white/50 leading-relaxed">
            <span className="text-white/70 font-semibold">Scoring method: </span>
            Score = 0.35 × Heat Score + 0.25 × Vegetation Deficiency + 0.25 × Open Land Suitability + 0.15 × Accessibility.
            {' '}<span className="text-amber-400">{result.recommendations.note}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {result.recommendations.features.slice(0, 9).map((f, i) => {
              const p = f.properties ?? {};
              const color = PRIORITY_COLORS[p.priority as string] ?? '#aaa';
              const isOpen = selectedRec?.grid_id === p.grid_id;
              return (
                <div key={i} onClick={() => setSelectedRec(isOpen ? null : p as Record<string, unknown>)}
                  className="bg-[#0d1526] border border-white/10 rounded-xl p-4 cursor-pointer hover:border-white/20 transition-all">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold" style={{ color }}>{p.priority as string}</span>
                    <span className="text-sm font-black text-white">{p.suitability_score as number}/100</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden mb-3">
                    <div className="h-full rounded-full" style={{ width: `${p.suitability_score as number}%`, background: color }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="text-center">
                      <div className="text-xs text-white/30">LST</div>
                      <div className="text-sm font-bold text-orange-400">{(p.surface_temperature as number)?.toFixed(1)}°C</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-white/30">NDVI</div>
                      <div className="text-sm font-bold text-emerald-400">{p.ndvi as number}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-xs text-white/30">Land</div>
                      <div className="text-xs font-bold text-white/70 capitalize">{p.land_cover as string}</div>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-white mb-1">{p.action as string}</div>
                  {isOpen && (
                    <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
                      <div className="text-xs text-white/60 leading-relaxed">{p.explanation as string}</div>
                      <div className="text-xs text-white/35 italic">{p.scoring_note as string}</div>
                      <div className="text-xs text-white/30">📍 {(p.latitude as number)?.toFixed(4)}°, {(p.longitude as number)?.toFixed(4)}°</div>
                    </div>
                  )}
                  <div className="text-xs text-white/25 mt-2">{isOpen ? '▲ Collapse' : '▼ Full analysis'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-xs text-white/25 italic">
        ⚠ LST is Land Surface Temperature — not air temperature. Suitability scores indicate environmental
        potential only, not land ownership or planning permissions. Data: Landsat 8/9, Sentinel-2, Google Dynamic World via GEE.
      </p>
    </div>
  );
};
