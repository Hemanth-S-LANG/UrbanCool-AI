import React, { useEffect, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, BarChart, Bar, ComposedChart, Area,
} from 'recharts';
import { fetchHistory } from '../services/api';
import type { HistoricalRecord } from '../types';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

export const HistoryPage: React.FC = () => {
  const [records, setRecords] = useState<HistoricalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchHistory(1)
      .then(r => setRecords(r.records))
      .catch(() => setError('Failed to load historical data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8"><LoadingSpinner message="Loading historical data..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;

  const chartData = records.map(r => ({
    date: r.date.slice(0, 7),
    avgTemp: r.avg_temperature,
    maxTemp: r.max_temperature,
    ndvi: r.avg_ndvi,
    vegPct: r.vegetation_pct,
    hotspots: r.hotspot_count,
  }));

  const latest = records[records.length - 1];
  const earliest = records[0];
  const tempChange = latest && earliest ? (latest.avg_temperature - earliest.avg_temperature).toFixed(2) : '—';
  const ndviChange = latest && earliest ? (latest.avg_ndvi - earliest.avg_ndvi).toFixed(3) : '—';

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6">
      <PageHeader
        title="Historical Trend Analysis"
        subtitle="Bengaluru LST and vegetation trends · 2022–2024"
        badge="Sample Data"
        icon={<TrendingUp size={20} />}
      />

      <div className="grid grid-cols-3 gap-4">
        <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="text-xs text-white/40">Temp Change (2yr)</div>
          <div className={`text-2xl font-bold mt-1 ${Number(tempChange) > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {Number(tempChange) > 0 ? '+' : ''}{tempChange}°C
          </div>
          <div className="text-xs text-white/30 mt-1">Apr 2022 → Oct 2024</div>
        </div>
        <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="text-xs text-white/40">NDVI Change (2yr)</div>
          <div className={`text-2xl font-bold mt-1 ${Number(ndviChange) < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {Number(ndviChange) > 0 ? '+' : ''}{ndviChange}
          </div>
          <div className="text-xs text-white/30 mt-1">Apr 2022 → Oct 2024</div>
        </div>
        <div className=" rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <div className="text-xs text-white/40">Hotspot Count (latest)</div>
          <div className="text-2xl font-bold text-orange-400 mt-1">{latest?.hotspot_count ?? '—'}</div>
          <div className="text-xs text-white/30 mt-1">High + Very High risk grids</div>
        </div>
      </div>

      {/* Temperature trend */}
      <div className=" rounded-xl p-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
        <h3 className="text-sm font-semibold text-white mb-4">Land Surface Temperature Trend</h3>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} unit="°C" domain={['auto', 'auto']} />
            <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 11 }} />
            <Legend wrapperStyle={{ fontSize: 12, color: '#ffffff80' }} />
            <Line type="monotone" dataKey="avgTemp" stroke="#f97316" strokeWidth={2} dot={{ fill: '#f97316', r: 4 }} name="Avg LST (°C)" />
            <Line type="monotone" dataKey="maxTemp" stroke="#dc2626" strokeWidth={2} strokeDasharray="4 2" dot={{ fill: '#dc2626', r: 3 }} name="Max LST (°C)" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* NDVI + Hotspots */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className=" rounded-xl p-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <h3 className="text-sm font-semibold text-white mb-4">Vegetation Coverage Trend</h3>
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="ndvi" domain={[0.2, 0.4]} tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} label={{ value: 'NDVI', angle: -90, position: 'insideLeft', fill: '#ffffff40', fontSize: 10 }} />
              <YAxis yAxisId="pct" orientation="right" domain={[30, 42]} tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" label={{ value: 'Veg%', angle: 90, position: 'insideRight', fill: '#ffffff40', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 11 }} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#ffffff80' }} />
              <Area yAxisId="pct" type="monotone" dataKey="vegPct" fill="#16a34a20" stroke="#86efac" strokeWidth={2} name="Vegetation %" />
              <Line yAxisId="ndvi" type="monotone" dataKey="ndvi" stroke="#16a34a" strokeWidth={2} dot={{ fill: '#16a34a', r: 4 }} name="Avg NDVI" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className=" rounded-xl p-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
          <h3 className="text-sm font-semibold text-white mb-4">Heat Hotspot Count Over Time</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)", fontSize: 11 }} />
              <Bar dataKey="hotspots" fill="#ea580c" radius={[4, 4, 0, 0]} name="Hotspots" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <p className="text-xs text-white/30 italic">
        Historical data based on published Bengaluru UHI research. LST is not equivalent to air temperature.
        Temperature reductions cannot be attributed to interventions without controlled before/after studies.
      </p>
    </div>
  );
};


