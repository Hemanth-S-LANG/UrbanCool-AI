export interface DashboardSummary {
  city: string;
  state: string;
  data_mode: string;
  avg_temperature: number;
  max_temperature: number;
  min_temperature: number;
  vegetation_coverage_pct: number;
  built_up_area_pct: number;
  total_grids: number;
  hotspot_count: number;
  green_space_recommendations: number;
  risk_distribution: Record<string, number>;
  avg_ndvi: number;
}

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: {
    type: string;
    coordinates: number[][][] | number[];
  };
  properties: Record<string, unknown>;
}

export interface GeoJSONCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
  data_mode: string;
  statistics?: LandCoverStat[];
  total_recommendations?: number;
  priority_distribution?: Record<string, number>;
  note?: string;
  scoring_weights?: Record<string, number>;
}

export interface LandCoverStat {
  class: string;
  count: number;
  percentage: number;
  color: string;
}

export interface TemperatureStats {
  analysis_id: number;
  data_mode: string;
  avg_temperature: number;
  max_temperature: number;
  min_temperature: number;
  std_deviation: number;
  risk_distribution: Record<string, number>;
  temperature_distribution: { range: string; count: number }[];
  total_grids: number;
}

export interface VegetationStats {
  analysis_id: number;
  data_mode: string;
  avg_ndvi: number;
  max_ndvi: number;
  min_ndvi: number;
  vegetation_coverage_pct: number;
  low_vegetation_pct: number;
  built_up_pct: number;
  ndvi_distribution: { category: string; count: number; pct: number }[];
  total_grids: number;
}

export interface HistoricalRecord {
  date: string;
  avg_temperature: number;
  max_temperature: number;
  avg_ndvi: number;
  vegetation_pct: number;
  hotspot_count: number;
  cloud_percentage: number;
}

export interface StudyArea {
  id: number;
  city_name: string;
  state: string;
  country: string;
  center_lat: number;
  center_lon: number;
}

export type Page =
  | 'overview'
  | 'global'
  | 'heatmap'
  | 'vegetation'
  | 'landcover'
  | 'recommendations'
  | 'history'
  | 'settings';

export type HeatRisk = 'low' | 'moderate' | 'high' | 'very_high';
