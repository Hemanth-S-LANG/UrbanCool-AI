import axios from 'axios';
import type {
  DashboardSummary, GeoJSONCollection, TemperatureStats,
  VegetationStats, HistoricalRecord, StudyArea,
} from '../types';

const BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

const api = axios.create({ baseURL: BASE, timeout: 30000 });

export const fetchDashboardSummary = (): Promise<DashboardSummary> =>
  api.get('/api/dashboard/summary').then(r => r.data);

export const fetchStudyAreas = (): Promise<StudyArea[]> =>
  api.get('/api/areas').then(r => r.data);

export const fetchTemperatureHeatmap = (id = 1): Promise<GeoJSONCollection> =>
  api.get(`/api/temperature/heatmap/${id}`).then(r => r.data);

export const fetchTemperatureStats = (id = 1): Promise<TemperatureStats> =>
  api.get(`/api/temperature/statistics/${id}`).then(r => r.data);

export const fetchNDVI = (id = 1): Promise<GeoJSONCollection> =>
  api.get(`/api/vegetation/ndvi/${id}`).then(r => r.data);

export const fetchVegetationStats = (id = 1): Promise<VegetationStats> =>
  api.get(`/api/vegetation/statistics/${id}`).then(r => r.data);

export const fetchLandCover = (id = 1): Promise<GeoJSONCollection> =>
  api.get(`/api/landcover/${id}`).then(r => r.data);

export const fetchRecommendations = (id = 1): Promise<GeoJSONCollection> =>
  api.get(`/api/recommendations/${id}`).then(r => r.data);

export const fetchHistory = (areaId = 1): Promise<{ records: HistoricalRecord[] }> =>
  api.get(`/api/history/${areaId}`).then(r => r.data);

export const startAnalysis = (payload: {
  study_area_id: number;
  start_date: string;
  end_date: string;
  satellite_source: string;
}) => api.post('/api/satellite/analyze', payload).then(r => r.data);

export const fetchSeasons = (): Promise<{ key: string; label: string }[]> =>
  api.get('/api/analyze/seasons').then(r => r.data);

export const fetchGeminiStatus = (): Promise<{ server_key_available: boolean; available?: boolean }> =>
  api.get('/api/gemini/status').then(r => ({ ...r.data, available: r.data.server_key_available }));

export const validateGroqKey = (api_key: string): Promise<{ valid: boolean; message: string }> =>
  api.post('/api/gemini/validate-key', { api_key }).then(r => r.data);

export const fetchGeminiAreaSummary = (payload: {
  area_name: string;
  season_label: string;
  avg_temp: number;
  max_temp: number;
  avg_ndvi: number;
  hotspot_count: number;
  total_grids: number;
  land_cover_distribution: Record<string, number>;
  top_recommendations: Record<string, unknown>[];
  api_key?: string;
}): Promise<{ summary: string; available: boolean }> =>
  api.post('/api/gemini/area-summary', payload).then(r => r.data);

export const fetchGeminiCellRecommendations = (payload: {
  area_name: string;
  season_label: string;
  cells: {
    lat: number; lon: number; surface_temp: number;
    ndvi: number; ndbi: number; ndwi: number;
    land_cover: string; suitability_score: number; grid_id: string;
  }[];
  api_key?: string;
}): Promise<{ recommendations: Record<string, unknown>[] }> =>
  api.post('/api/gemini/recommend', payload).then(r => r.data);

export const fetchAnalysisHistory = (): Promise<{ analyses: Record<string, unknown>[] }> =>
  api.get('/api/analyze/history').then(r => r.data);
