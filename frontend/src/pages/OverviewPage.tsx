import React, { useEffect, useState } from 'react';
import { Thermometer, Leaf, Flame, MapPin, TreePine, BarChart3 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { fetchDashboardSummary } from '../services/api';
import type { DashboardSummary } from '../types';
import { KpiCard } from '../components/ui/KpiCard';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const RISK_COLORS: Record<string, string> = {
  low: '#16a34a', moderate: '#ca8a04', high: '#ea580c', very_high: '#dc2626',
};

export const OverviewPage: React.FC = () => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboardSummary()
      .then(setData)
      .catch(() => setError('Failed to load dashboard data. Is the backend running?'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8"><LoadingSpinner message="Loading dashboard..." /></div>;
  if (error) return <div className="p-8"><ErrorBanner message={error} /></div>;
  if (!data) return null;

  const riskPieData = Object.entries(data.risk_distribution).map(([k, v]) => ({
    name: k.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase()),
    value: v,
    color: RISK_COLORS[k],
  }));

  const vegData = [
    { name: 'Vegetation', value: data.vegetation_coverage_pct, fill: '#16a34a' },
    { name: 'Built-up', value: data.built_up_area_pct, fill: '#6b7280' },
    { name: 'Other', value: Math.max(0, 100 - data.vegetation_coverage_pct - data.built_up_area_pct), fill: '#d97706' },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8">
      <PageHeader
        title="Climate Intelligence Overview"
        subtitle={`Bengaluru, Karnataka · Land Surface Temperature Analysis`}
        badge="🛰 Live GEE Data"
        icon={<BarChart3 size={20} />}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard
          title="Avg LST"
          value={data.avg_temperature.toFixed(1)}
          unit="°C"
          subtitle="Land Surface Temp"
          icon={<Thermometer size={16} />}
          color="amber"
        />
        <KpiCard
          title="Max LST"
          value={data.max_temperature.toFixed(1)}
          unit="°C"
          subtitle="Peak temperature"
          icon={<Flame size={16} />}
          color="red"
        />
        <KpiCard
          title="Min LST"
          value={data.min_temperature.toFixed(1)}
          unit="°C"
          subtitle="Coolest zone"
          icon={<Thermometer size={16} />}
          color="blue"
        />
        <KpiCard
          title="Vegetation"
          value={data.vegetation_coverage_pct.toFixed(1)}
          unit="%"
          subtitle={`NDVI avg: ${data.avg_ndvi}`}
          icon={<Leaf size={16} />}
          color="emerald"
        />
        <KpiCard
          title="Heat Hotspots"
          value={data.hotspot_count}
          subtitle="High + Very High risk"
          icon={<Flame size={16} />}
          color="red"
        />
        <KpiCard
          title="Green Sites"
          value={data.green_space_recommendations}
          subtitle="Recommended locations"
          icon={<TreePine size={16} />}
          color="emerald"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Heat Risk Pie */}
        <div className="rounded-xl p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Heat Risk Distribution</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={riskPieData} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                {riskPieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} />
              <Legend wrapperStyle={{ color: 'var(--text-secondary)', fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Land Cover Bar */}
        <div className="rounded-xl p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
          <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Land Coverage Breakdown</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={vegData} barSize={48}>
              <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }} formatter={(v: number) => [`${v.toFixed(1)}%`]} />
              {vegData.map((d, i) => <Bar key={i} dataKey="value" fill={d.fill} radius={[4, 4, 0, 0]} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Low Risk Zones', value: data.risk_distribution.low ?? 0, valueColor: '#16a34a', bg: 'rgba(22,163,74,0.08)', borderColor: 'rgba(22,163,74,0.2)' },
          { label: 'Moderate Risk',  value: data.risk_distribution.moderate ?? 0, valueColor: '#d97706', bg: 'rgba(217,119,6,0.08)', borderColor: 'rgba(217,119,6,0.2)' },
          { label: 'High / Very High Risk', value: data.hotspot_count, valueColor: '#dc2626', bg: 'rgba(220,38,38,0.08)', borderColor: 'rgba(220,38,38,0.2)' },
        ].map(c => (
          <div key={c.label} className="rounded-xl p-4" style={{ background: c.bg, border: `1px solid ${c.borderColor}` }}>
            <div className="text-3xl font-bold" style={{ color: c.valueColor }}>{c.value}</div>
            <div className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{c.label}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>grid cells · {data.total_grids} total</div>
          </div>
        ))}
      </div>

      <p className="text-xs italic" style={{ color: 'var(--text-muted)' }}>
        ⚠ LST (Land Surface Temperature) is not equivalent to air temperature experienced by humans.
        Sample data based on published Bengaluru UHI research data.
      </p>
    </div>
  );
};
