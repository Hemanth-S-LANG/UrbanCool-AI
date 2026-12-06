import React, { useEffect, useRef, useState } from 'react';
import {
  MapContainer, TileLayer, GeoJSON, useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import {
  Globe, Thermometer, Leaf, Map, Sparkles,
  AlertTriangle, CheckCircle, Loader, Info,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts';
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
  low: '#6ee7b7', moderate: '#fde047', high: '#f97316', very_high: '#dc2626'
};
const LC_COLORS: Record<string, string> = {
  trees:'#166534', grass:'#86efac', built:'#6b7280',
  bare:'#d97706', water:'#1d4ed8', shrub:'#16a34a', crops:'#a3e635',
};
const PRIORITY_COLORS: Record<string, string> = {
  'Critical Priority': '#dc2626', 'High Priority': '#ea580c',
  'Moderate Priority': '#ca8a04', 'Low Priority': '#16a34a',
};

type Layer = 'temperature' | 'vegetation' | 'landcover';

// ---- Draw control component ----
interface DrawControlProps {
  onBBoxSelected: (bbox: BBox) => void;
  onSizeError: (msg: string) => void;
}

// Approximate degrees → km (rough, good enough for guidance)
function degToKm(latSpan: number, lonSpan: number, centerLat: number): number {
  const latKm = latSpan * 111;
  const lonKm = lonSpan * 111 * Math.cos((centerLat * Math.PI) / 180);
  return Math.round((latKm + lonKm) / 2);
}

const DrawControl: React.FC<DrawControlProps> = ({ onBBoxSelected, onSizeError }) => {
  const map = useMap();
  // Use a stable ref that never changes — created once outside render
  const drawnItemsRef = useRef<L.FeatureGroup | null>(null);
  const drawControlRef = useRef<L.Control | null>(null);

  useEffect(() => {
    // Create feature group once
    const drawnItems = new L.FeatureGroup();
    drawnItemsRef.current = drawnItems;
    map.addLayer(drawnItems);

    const drawControl = new (L.Control as unknown as {
      Draw: new (opts: unknown) => L.Control
    }).Draw({
      edit: { featureGroup: drawnItems },
      draw: {
        rectangle: {
          shapeOptions: { color: '#10b981', weight: 2, fillOpacity: 0.15 },
          showArea: true,
        },
        polygon: {
          shapeOptions: { color: '#10b981', weight: 2, fillOpacity: 0.15 },
          showArea: true,
        },
        circle: {
          shapeOptions: { color: '#10b981', weight: 2, fillOpacity: 0.15 },
          showRadius: true,
        },
        marker: false, polyline: false, circlemarker: false,
      },
    });

    drawControlRef.current = drawControl;
    map.addControl(drawControl);

    // When a new shape is drawn
    const onCreated = (e: L.LeafletEvent) => {
      const event = e as L.DrawEvents.Created;

      // Always clear ALL previous shapes first
      drawnItems.clearLayers();

      const layer = event.layer;
      let bounds: L.LatLngBounds;

      if (layer instanceof L.Circle) {
        bounds = layer.getBounds();
      } else if (layer instanceof L.Polygon || layer instanceof L.Rectangle) {
        bounds = (layer as L.Polygon).getBounds();
      } else {
        return;
      }

      const latSpan = bounds.getNorth() - bounds.getSouth();
      const lonSpan = bounds.getEast() - bounds.getWest();
      const centerLat = (bounds.getNorth() + bounds.getSouth()) / 2;
      const approxKm = degToKm(latSpan, lonSpan, centerLat);

      // Validate size BEFORE adding to map
      if (latSpan < 0.02 || lonSpan < 0.02) {
      onSizeRef.current(
          `Area too small (~${approxKm}km). ` +
          `Draw a larger area — aim for at least a city district or suburb (roughly 5km × 5km or bigger). ` +
          `Zoom out and redraw.`
        );
        return; // Don't add the shape, don't fire onBBoxSelected
      }

      if (latSpan > 5 || lonSpan > 5) {
        onSizeRef.current(
          `Area too large. ` +
          `Maximum is roughly 500km × 500km. ` +
          `Zoom in and draw a smaller area (a city or metropolitan region).`
        );
        return;
      }

      // Size is valid — add shape and fire callback
      drawnItems.addLayer(layer);

      onBBoxRef.current({
        min_lat: bounds.getSouth(),
        max_lat: bounds.getNorth(),
        min_lon: bounds.getWest(),
        max_lon: bounds.getEast(),
      });

      onSizeRef.current(''); // Clear any previous error
    };

    // When shapes are deleted via the delete tool
    const onDeleted = () => {
      drawnItems.clearLayers();
    };

    // When editing is cancelled — clear to avoid ghost shapes
    const onEditRevert = () => {
      // nothing needed — edit reverts in place
    };

    map.on(L.Draw.Event.CREATED, onCreated);
    map.on(L.Draw.Event.DELETED, onDeleted);

    return () => {
      map.off(L.Draw.Event.CREATED, onCreated);
      map.off(L.Draw.Event.DELETED, onDeleted);
      if (drawControlRef.current) map.removeControl(drawControlRef.current);
      map.removeLayer(drawnItems);
    };
  }, [map]); // ← only depends on map, NOT on callbacks to avoid stale closures

  // Update callbacks via refs so the effect doesn't re-run
  const onBBoxRef = useRef(onBBoxSelected);
  const onSizeRef = useRef(onSizeError);
  useEffect(() => { onBBoxRef.current = onBBoxSelected; }, [onBBoxSelected]);
  useEffect(() => { onSizeRef.current = onSizeError; }, [onSizeError]);

  return null;
};

// ---- Main page ----
export const GlobalAnalysisPage: React.FC = () => {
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

  const handleBBoxSelected = (b: BBox) => {
    setBBox(b);
    setResult(null);
    setError('');
    setSizeError('');
    setSelectedCell(null);
  };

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
        ?.response?.data?.error ?? 'Analysis failed. Try a smaller area or different date range.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const tempStyle = (feature: GeoJSON.Feature | undefined) => ({
    fillColor: (feature?.properties?.color as string) ?? '#aaa',
    fillOpacity: 0.72, color: 'rgba(255,255,255,0.08)', weight: 0.5,
  });

  const vegStyle = (feature: GeoJSON.Feature | undefined) => {
    const ndvi = feature?.properties?.ndvi as number ?? 0;
    const c = ndvi > 0.5 ? '#166534' : ndvi > 0.3 ? '#16a34a'
            : ndvi > 0.1 ? '#86efac' : ndvi > 0 ? '#fef08a' : '#6b7280';
    return { fillColor: c, fillOpacity: 0.75, color: 'rgba(255,255,255,0.08)', weight: 0.5 };
  };

  const lcStyle = (feature: GeoJSON.Feature | undefined) => ({
    fillColor: (feature?.properties?.color as string) ?? '#aaa',
    fillOpacity: 0.80, color: 'rgba(255,255,255,0.08)', weight: 0.5,
  });

  const onEachTemp = (feature: GeoJSON.Feature, layer: L.Layer) => {
    const p = feature.properties ?? {};
    layer.bindTooltip(
      `<div style="background:#0d1526;border:1px solid rgba(255,255,255,0.15);border-radius:6px;padding:8px;color:#fff;font-size:12px;min-width:160px">
        <b>${p.grid_id}</b><br/>
        🌡 ${(p.surface_temperature as number)?.toFixed(1)}°C &nbsp;
        🌿 NDVI: ${p.ndvi}<br/>
        <span style="color:${p.color};font-weight:600">${(p.heat_risk as string)?.replace('_',' ').toUpperCase()} RISK</span>
      </div>`,
      { sticky: true, opacity: 1 }
    );
    layer.on('click', () => setSelectedCell(p as Record<string, unknown>));
  };

  const riskBarData = result ? Object.entries(result.statistics.risk_distribution).map(([k, v]) => ({
    name: k.replace('_',' '), value: v, color: HEAT_COLORS[k],
  })) : [];

  const lcBarData = result ? Object.entries(result.statistics.land_cover_distribution)
    .sort((a,b) => b[1]-a[1]).map(([k,v]) => ({ name: k, value: v, color: LC_COLORS[k] ?? '#aaa' })) : [];

  const dataModeBadge = result?.data_mode === 'live'
    ? '🛰 Live GEE Data'
    : result?.data_mode === 'synthetic_fallback'
    ? '⚠ Synthetic Fallback'
    : null;

  return (
    <div className="p-8 space-y-6">
      <PageHeader
        title="Global Heat Analysis"
        subtitle="Draw any area on Earth — get real satellite heat analysis instantly"
        icon={<Globe size={20} />}
        badge={dataModeBadge ?? undefined}
      />

      {/* Instructions banner */}
      {!bbox && !result && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex items-start gap-3">
          <Info size={18} className="text-blue-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-blue-400 mb-1">How to use</div>
            <div className="text-xs text-white/60 leading-relaxed">
              Use the <strong className="text-white">draw tools</strong> on the left side of the map to draw a
              <strong className="text-white"> rectangle, polygon or circle</strong> around any city or area on Earth.
              Then set a date range and click <strong className="text-white">Run Analysis</strong>.
              The app will fetch real satellite data from Google Earth Engine for that exact area.
            </div>
          </div>
        </div>
      )}

      {/* Controls row */}
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="text-xs text-white/40 block mb-1">Area Name (optional)</label>
          <input
            value={areaName}
            onChange={e => setAreaName(e.target.value)}
            placeholder="e.g. Mumbai, Tokyo, Chicago..."
            className="bg-[#0d1526] border border-white/10 text-white text-sm rounded-lg px-3 py-2 w-52 focus:outline-none focus:border-emerald-500/50"
          />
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
        <button
          onClick={runAnalysis}
          disabled={!bbox || loading}
          className={`flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
            bbox && !loading
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
              : 'bg-white/5 text-white/30 cursor-not-allowed'
          }`}
        >
          {loading ? <><Loader size={16} className="animate-spin" /> Analysing...</> : <><Globe size={16} /> Run Analysis</>}
        </button>
        {bbox && (
          <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
            ✓ Area selected · {(bbox.max_lat - bbox.min_lat).toFixed(2)}° × {(bbox.max_lon - bbox.min_lon).toFixed(2)}°
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Size error */}
      {sizeError && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-amber-400 mb-1">Area size issue — redraw</div>
            <div className="text-xs text-white/60 leading-relaxed">{sizeError}</div>
          </div>
        </div>
      )}

      {/* Size guidance — only show before first draw */}
      {!result && !bbox && !sizeError && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              label: '✅ Ideal — City district',
              desc: '5 km × 5 km to 50 km × 50 km',
              example: 'e.g. Koramangala (Bengaluru), Bandra (Mumbai), a borough in London',
              color: 'border-emerald-500/20 bg-emerald-500/5',
              labelColor: 'text-emerald-400',
            },
            {
              label: '✅ Works — Full metro city',
              desc: '50 km × 50 km to 300 km × 300 km',
              example: 'e.g. All of Bengaluru, Greater Tokyo, Greater London',
              color: 'border-blue-500/20 bg-blue-500/5',
              labelColor: 'text-blue-400',
            },
            {
              label: '❌ Too small — Will be rejected',
              desc: 'Less than ~2 km × 2 km',
              example: 'A single street, one park, or one building — not enough satellite pixels',
              color: 'border-red-500/20 bg-red-500/5',
              labelColor: 'text-red-400',
            },
          ].map(g => (
            <div key={g.label} className={`border rounded-xl p-4 ${g.color}`}>
              <div className={`text-xs font-semibold mb-1 ${g.labelColor}`}>{g.label}</div>
              <div className="text-sm font-bold text-white mb-1">{g.desc}</div>
              <div className="text-xs text-white/40 leading-relaxed">{g.example}</div>
            </div>
          ))}
        </div>
      )}

      {/* Stats row (shows after analysis) */}
      {result && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { label: 'Avg LST', val: `${result.statistics.avg_temperature}°C`, color: 'text-amber-400' },
            { label: 'Max LST', val: `${result.statistics.max_temperature}°C`, color: 'text-red-400' },
            { label: 'Min LST', val: `${result.statistics.min_temperature}°C`, color: 'text-blue-400' },
            { label: 'Avg NDVI', val: result.statistics.avg_ndvi.toString(), color: 'text-emerald-400' },
            { label: 'Hotspots', val: result.statistics.hotspot_count.toString(), color: 'text-orange-400' },
            { label: 'Green Sites', val: result.statistics.recommendation_count.toString(), color: 'text-emerald-400' },
          ].map(s => (
            <div key={s.label} className="bg-[#0d1526] border border-white/10 rounded-xl p-3 text-center">
              <div className="text-xs text-white/40">{s.label}</div>
              <div className={`text-lg font-bold ${s.color} mt-1`}>{s.val}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Map */}
        <div className="lg:col-span-2 bg-[#0d1526] border border-white/10 rounded-xl overflow-hidden">
          {/* Layer switcher */}
          {result && (
            <div className="p-3 border-b border-white/10 flex items-center gap-2">
              {([
                { id: 'temperature', label: 'Temperature', icon: <Thermometer size={12}/> },
                { id: 'vegetation',  label: 'Vegetation',  icon: <Leaf size={12}/> },
                { id: 'landcover',   label: 'Land Cover',  icon: <Map size={12}/> },
              ] as const).map(l => (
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

          <div style={{ height: 500 }}>
            <MapContainer center={[20, 0]} zoom={2} style={{ height:'100%', width:'100%' }} scrollWheelZoom>
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <DrawControl onBBoxSelected={handleBBoxSelected} onSizeError={setSizeError} />

              {result && activeLayer === 'temperature' && (
                <GeoJSON key="temp" data={result.temperature_layer}
                  style={tempStyle} onEachFeature={onEachTemp} />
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
          <div className="p-3 border-t border-white/5">
            {activeLayer === 'temperature' && (
              <div className="flex flex-wrap gap-3">
                {[['Low <32°C','#6ee7b7'],['Moderate 32-36°C','#fde047'],
                  ['High 36-40°C','#f97316'],['Very High >40°C','#dc2626']].map(([l,c]) => (
                  <div key={l} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{background:c}}/>
                    <span className="text-xs text-white/50">{l}</span>
                  </div>
                ))}
              </div>
            )}
            {activeLayer === 'vegetation' && (
              <div className="flex flex-wrap gap-3">
                {[['Dense >0.5','#166534'],['Moderate 0.3-0.5','#16a34a'],
                  ['Sparse 0.1-0.3','#86efac'],['Built-up <0.1','#6b7280']].map(([l,c]) => (
                  <div key={l} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{background:c}}/>
                    <span className="text-xs text-white/50">{l}</span>
                  </div>
                ))}
              </div>
            )}
            {activeLayer === 'landcover' && (
              <div className="flex flex-wrap gap-3">
                {Object.entries(LC_COLORS).map(([k,c]) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-sm" style={{background:c}}/>
                    <span className="text-xs text-white/50 capitalize">{k}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right panel */}
        <div className="space-y-4 overflow-y-auto" style={{maxHeight: 600}}>

          {/* Cell detail */}
          {selectedCell ? (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide">Selected Cell</div>
              <div className="p-2 rounded-lg text-xs text-center font-bold"
                style={{background: (HEAT_COLORS[(selectedCell.heat_risk as string)]??'#aaa')+'20',
                        color: HEAT_COLORS[(selectedCell.heat_risk as string)]??'#aaa'}}>
                {(selectedCell.heat_risk as string)?.replace('_',' ').toUpperCase()} HEAT RISK
              </div>
              {[
                ['Latitude', `${selectedCell.latitude}°`],
                ['Longitude', `${selectedCell.longitude}°`],
                ['Surface Temp', `${(selectedCell.surface_temperature as number)?.toFixed(2)}°C`],
                ['NDVI', `${selectedCell.ndvi}`],
                ['Data Source', selectedCell.data_source as string],
              ].map(([k,v]) => (
                <div key={k} className="flex justify-between text-xs border-b border-white/5 py-1">
                  <span className="text-white/40">{k}</span>
                  <span className="text-white font-medium">{v}</span>
                </div>
              ))}
              {/* LST bar */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-white/40">Temperature scale</span>
                  <span className="text-white">{(selectedCell.surface_temperature as number)?.toFixed(1)}°C</span>
                </div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{
                    width:`${Math.min(100,Math.max(0,((selectedCell.surface_temperature as number)-20)/30*100))}%`,
                    background: `linear-gradient(to right,#6ee7b7,${HEAT_COLORS[selectedCell.heat_risk as string]??'#f97316'})`,
                  }}/>
                </div>
              </div>
            </div>
          ) : (
            !result && (
              <div className="bg-[#0d1526] border border-white/10 rounded-xl p-6 text-center">
                <div className="text-3xl mb-3">🌍</div>
                <div className="text-sm font-semibold text-white mb-2">Draw an area to begin</div>
                <div className="text-xs text-white/40 leading-relaxed">
                  Use the rectangle, polygon or circle tool on the map.
                  Any city, any country — worldwide coverage.
                </div>
              </div>
            )
          )}

          {/* Risk distribution chart */}
          {result && (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Heat Risk Distribution</div>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={riskBarData} barSize={28}>
                  <XAxis dataKey="name" tick={{fill:'#ffffff60',fontSize:10}} axisLine={false} tickLine={false}/>
                  <YAxis tick={{fill:'#ffffff40',fontSize:10}} axisLine={false} tickLine={false}/>
                  <Tooltip contentStyle={{background:'#0d1526',border:'1px solid rgba(255,255,255,0.1)',borderRadius:8,color:'#fff',fontSize:11}}/>
                  <Bar dataKey="value" radius={[4,4,0,0]}>
                    {riskBarData.map((e,i) => <Cell key={i} fill={e.color}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Land cover chart */}
          {result && lcBarData.length > 0 && (
            <div className="bg-[#0d1526] border border-white/10 rounded-xl p-4">
              <div className="text-xs font-semibold text-white/60 uppercase tracking-wide mb-3">Land Cover Breakdown</div>
              <div className="space-y-1.5">
                {lcBarData.map(d => (
                  <div key={d.name}>
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className="text-white/60 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-sm inline-block" style={{background:d.color}}/>
                        {d.name}
                      </span>
                      <span className="text-white">{d.value}</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width:`${(d.value/(result?.statistics.total_grids??1))*100}%`,
                        background: d.color,
                      }}/>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Green Space Recommendations — full honest panel */}
      {result && result.recommendations.features.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-center text-emerald-400">
              <Sparkles size={16}/>
            </div>
            <div>
              <div className="text-base font-bold text-white">
                Green Space Suitability Assessment
              </div>
              <div className="text-xs text-white/40">
                Weighted spatial scoring based on satellite-measured LST, NDVI and land cover — not AI prediction
              </div>
            </div>
          </div>

          {/* Methodology transparency box */}
          <div className="bg-white/3 border border-white/10 rounded-xl p-4 text-xs text-white/50 leading-relaxed">
            <span className="text-white/70 font-semibold">How scores are computed: </span>
            Score = 0.35 × Heat Score (from LST) + 0.25 × Vegetation Deficiency (from NDVI) + 0.25 × Open Land Suitability (from land cover) + 0.15 × Accessibility (proximity to area center).
            Higher score = higher environmental case for green-space development.
            {' '}<span className="text-amber-400">{result.recommendations.note}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {result.recommendations.features.slice(0, 9).map((f, i) => {
              const p = f.properties ?? {};
              const color = PRIORITY_COLORS[p.priority as string] ?? '#aaa';
              return (
                <div key={i}
                  onClick={() => setSelectedRec(selectedRec?.grid_id === p.grid_id ? null : p as Record<string,unknown>)}
                  className="bg-[#0d1526] border border-white/10 rounded-xl p-4 cursor-pointer hover:border-white/20 transition-all">
                  {/* Header */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold" style={{color}}>{p.priority as string}</span>
                    <span className="text-sm font-black text-white">{p.suitability_score as number}/100</span>
                  </div>
                  {/* Score bar */}
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden mb-3">
                    <div className="h-full rounded-full" style={{
                      width:`${p.suitability_score as number}%`, background: color
                    }}/>
                  </div>
                  {/* Key metrics */}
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
                  {/* Action */}
                  <div className="text-xs font-semibold text-white mb-2">{p.action as string}</div>
                  {/* Expandable explanation */}
                  {selectedRec?.grid_id === p.grid_id && (
                    <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
                      <div className="text-xs text-white/60 leading-relaxed">{p.explanation as string}</div>
                      <div className="text-xs text-white/35 italic">{p.scoring_note as string}</div>
                      <div className="text-xs text-white/30">
                        📍 {(p.latitude as number)?.toFixed(4)}°, {(p.longitude as number)?.toFixed(4)}°
                      </div>
                    </div>
                  )}
                  <div className="text-xs text-white/25 mt-2">
                    {selectedRec?.grid_id === p.grid_id ? '▲ Click to collapse' : '▼ Click for full analysis'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-xs text-white/25 italic">
        ⚠ LST is Land Surface Temperature measured by satellite — not equivalent to air temperature.
        Analysis uses Landsat 8/9 (LST), Sentinel-2 (NDVI), and Google Dynamic World (land cover) via Google Earth Engine.
        Suitability scores indicate environmental potential only — not verified land ownership or planning permissions.
      </p>
    </div>
  );
};
