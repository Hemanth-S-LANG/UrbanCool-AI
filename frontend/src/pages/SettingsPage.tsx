import React from 'react';
import {
  Info, Thermometer, Leaf, Map, Sparkles,
  Globe, Satellite, BookOpen, ExternalLink, Flame,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';

const Section: React.FC<{ icon: React.ReactNode; title: string; color?: string; children: React.ReactNode }> =
  ({ icon, title, color = '#10b981', children }) => (
    <div className="rounded-xl p-5 space-y-3" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ background: color + '18', border: `1px solid ${color}30`, color }}>
          {icon}
        </div>
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h3>
      </div>
      {children}
    </div>
  );

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between items-start text-xs py-1.5" style={{ borderBottom: '1px solid var(--border)' }}>
    <span style={{ color: 'var(--text-muted)' }}>{label}</span>
    <span className="font-medium text-right max-w-[60%]" style={{ color: 'var(--text-secondary)' }}>{value}</span>
  </div>
);

export const SettingsPage: React.FC = () => (
  <div className="p-4 sm:p-6 lg:p-8 space-y-6">
    <PageHeader
      title="About UrbanHeat AI"
      subtitle="How it works, what the data means, and how to get the most out of it"
      icon={<Info size={20} />}
    />

    {/* What is this */}
    <Section icon={<Flame size={18} />} title="What is UrbanHeat AI?">
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        UrbanHeat AI is a geospatial climate intelligence tool that uses real satellite imagery to detect
        Urban Heat Island (UHI) effects — areas in cities that are significantly hotter than surrounding
        regions due to concrete, buildings, and lack of vegetation.
      </p>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        It helps identify <strong style={{ color: 'var(--text-primary)' }}>where cities are hottest</strong>,
        {' '}<strong style={{ color: 'var(--text-primary)' }}>why those spots are hot</strong>, and
        {' '}<strong style={{ color: 'var(--text-primary)' }}>where to plant trees</strong> to cool them down.
      </p>
    </Section>

    {/* How to use */}
    <Section icon={<BookOpen size={18} />} title="How to Use">
      <ol className="space-y-3">
        {[
          ['🌍 Global Analysis', 'Draw a rectangle or circle over any city on Earth. Select a season and click Run Analysis to get real satellite data for that area.'],
          ['🌡 Heatmap Analysis', 'See the Land Surface Temperature map for Bengaluru (or your drawn area). Click any grid cell to see its exact temperature and vegetation index.'],
          ['🌿 Vegetation', 'View NDVI (how green an area is). Values above 0.4 = healthy vegetation. Below 0.1 = concrete or bare ground.'],
          ['🗺 Land Cover', 'See what type of land each area is — trees, grass, built-up, water, bare ground. Powered by Google Dynamic World.'],
          ['✨ AI Recommendations', 'See which locations are highest priority for tree plantation. Add a free Groq key to get AI-written explanations for each site.'],
          ['📈 Historical Trends', 'Compare how Bengaluru\'s temperature and vegetation have changed from 2022 to 2024.'],
        ].map(([step, desc], i) => (
          <li key={i} className="flex gap-3 text-xs leading-relaxed">
            <span className="font-bold shrink-0 mt-0.5" style={{ color: 'var(--accent)' }}>{i + 1}.</span>
            <div>
              <div className="font-semibold mb-0.5" style={{ color: 'var(--text-primary)' }}>{step}</div>
              <div style={{ color: 'var(--text-secondary)' }}>{desc}</div>
            </div>
          </li>
        ))}
      </ol>
    </Section>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* What LST means */}
      <Section icon={<Thermometer size={18} />} title="Understanding LST" color="#f97316">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>LST (Land Surface Temperature)</strong> is the
          temperature of the ground surface as measured by satellite. It is <em>not</em> the air temperature
          you feel — it is typically 5–15°C higher in urban areas.
        </p>
        <div className="space-y-1 mt-1">
          {[
            ['< 32°C', 'Low risk — green zones, water bodies', '#6ee7b7'],
            ['32–36°C', 'Moderate — mixed urban/green areas', '#fde047'],
            ['36–40°C', 'High — dense urban zones', '#f97316'],
            ['> 40°C', 'Very High — extreme heat islands', '#dc2626'],
          ].map(([range, label, color]) => (
            <div key={range} className="flex items-center gap-2 text-xs">
              <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} />
              <span className="font-mono font-bold" style={{ color }}>{range}</span>
              <span style={{ color: 'var(--text-muted)' }}>{label}</span>
            </div>
          ))}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
          Formula: DN × 0.00341802 + 149.0 − 273.15 (Landsat Band 10, NASA official scaling)
        </p>
      </Section>

      {/* What NDVI means */}
      <Section icon={<Leaf size={18} />} title="Understanding NDVI" color="#16a34a">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>NDVI (Normalized Difference Vegetation Index)</strong> measures
          how green and healthy vegetation is. Plants absorb red light but reflect near-infrared — the
          formula captures this difference.
        </p>
        <div className="space-y-1 mt-1">
          {[
            ['> 0.5', 'Dense forest / healthy vegetation', '#166534'],
            ['0.3–0.5', 'Moderate vegetation / parks', '#16a34a'],
            ['0.1–0.3', 'Sparse grass or scrub', '#86efac'],
            ['< 0.1', 'Built-up / concrete / bare ground', '#6b7280'],
          ].map(([range, label, color]) => (
            <div key={range} className="flex items-center gap-2 text-xs">
              <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} />
              <span className="font-mono font-bold" style={{ color }}>{range}</span>
              <span style={{ color: 'var(--text-muted)' }}>{label}</span>
            </div>
          ))}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-faint)' }}>
          Formula: (NIR − Red) / (NIR + Red) using Sentinel-2 Bands 8 and 4
        </p>
      </Section>

      {/* Data sources */}
      <Section icon={<Satellite size={18} />} title="Data Sources" color="#60a5fa">
        <div className="space-y-0.5">
          <Row label="Temperature (LST)" value="Landsat 8/9 Collection 2 Level-2 · NASA" />
          <Row label="Vegetation (NDVI)" value="Sentinel-2 SR Harmonized · ESA/Copernicus" />
          <Row label="Land Cover" value="Google Dynamic World V1 · Google/WRI" />
          <Row label="Satellite Access" value="Google Earth Engine API" />
          <Row label="Base Maps" value="OpenStreetMap contributors" />
          <Row label="AI Recommendations" value="Groq (openai/gpt-oss-120b)" />
        </div>
        <p className="text-xs mt-1" style={{ color: 'var(--text-faint)' }}>
          All satellite data is real and updated — not simulated. Data freshness depends on the selected season.
        </p>
      </Section>

      {/* Get Groq key */}
      <Section icon={<Sparkles size={18} />} title="Enable AI Recommendations" color="#c084fc">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          AI-written recommendations are powered by <strong style={{ color: 'var(--text-primary)' }}>Groq</strong> —
          a free AI API. Each user supplies their own key so there's no cost to you.
        </p>
        <ol className="space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <li>1. Go to <strong style={{ color: 'var(--text-primary)' }}>console.groq.com</strong> and sign up (free, no credit card)</li>
          <li>2. Click <strong style={{ color: 'var(--text-primary)' }}>API Keys → Create API Key</strong></li>
          <li>3. Copy the key (starts with <code style={{ color: '#c084fc' }}>gsk_</code>)</li>
          <li>4. Paste it in the <strong style={{ color: 'var(--text-primary)' }}>Global Analysis</strong> page → AI Key field</li>
        </ol>
        <a
          href="https://console.groq.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold mt-1 px-3 py-2 rounded-lg transition-all"
          style={{ background: 'rgba(192,132,252,0.12)', border: '1px solid rgba(192,132,252,0.3)', color: '#c084fc' }}
        >
          <ExternalLink size={12} /> Get free Groq key
        </a>
      </Section>
    </div>

    {/* SDG connection */}
    <div className="rounded-xl p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
      <div className="flex items-center gap-3 mb-3">
        <Globe size={18} style={{ color: '#60a5fa' }} />
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>UN Sustainable Development Goals</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { sdg: 'SDG 13', title: 'Climate Action', desc: 'Identifying heat islands and enabling data-driven interventions to reduce urban warming.', color: '#16a34a' },
          { sdg: 'SDG 11', title: 'Sustainable Cities', desc: 'Helping urban planners prioritise green-space development for healthier, cooler cities.', color: '#2563eb' },
        ].map(s => (
          <div key={s.sdg} className="rounded-lg p-3" style={{ background: s.color + '10', border: `1px solid ${s.color}25` }}>
            <div className="text-xs font-bold mb-1" style={{ color: s.color }}>{s.sdg} — {s.title}</div>
            <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{s.desc}</div>
          </div>
        ))}
      </div>
    </div>

    <p className="text-xs text-center" style={{ color: 'var(--text-faint)' }}>
      UrbanHeat AI · Built with Landsat 8/9, Sentinel-2, Google Dynamic World, GEE, FastAPI, React · SDG 13 &amp; 11
    </p>
  </div>
);
