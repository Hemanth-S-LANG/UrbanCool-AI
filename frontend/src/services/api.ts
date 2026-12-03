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
