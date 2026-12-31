/**
 * LocalStorage cache for analysis results.
 * Stores the last N analyses with a 7-day expiry.
 * No server needed — each user's browser is their own cache.
 */

import type { AnalysisResult, BBox } from '../types';

const CACHE_KEY   = 'urbanheat-analyses';
const MAX_ENTRIES = 5;           // keep last 5 analyses per user
const TTL_MS      = 7 * 24 * 60 * 60 * 1000;  // 7 days

export interface CachedAnalysis {
  id: string;             // unique: bbox + season
  area_name: string;
  season_label: string;
  bbox: BBox;
  saved_at: number;       // Date.now()
  expires_at: number;
  result: AnalysisResult;
}

function readCache(): CachedAnalysis[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const all: CachedAnalysis[] = JSON.parse(raw);
    // Drop expired entries while reading
    const now = Date.now();
    return all.filter(e => e.expires_at > now);
  } catch {
    return [];
  }
}

function writeCache(entries: CachedAnalysis[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entries));
  } catch {
    // localStorage full — clear and retry
    localStorage.removeItem(CACHE_KEY);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(entries.slice(0, 2))); } catch { /* ignore */ }
  }
}

export function saveAnalysis(result: AnalysisResult, season_label: string): void {
  const entries = readCache();
  const id = `${result.bbox.min_lat.toFixed(2)}_${result.bbox.min_lon.toFixed(2)}_${(result as AnalysisResult & { season?: string }).season ?? 'unknown'}`;
  const now = Date.now();

  const entry: CachedAnalysis = {
    id,
    area_name: result.area_name ?? 'Custom Area',
    season_label,
    bbox: result.bbox,
    saved_at: now,
    expires_at: now + TTL_MS,
    result,
  };

  // Replace existing same id or prepend new
  const updated = [entry, ...entries.filter(e => e.id !== id)].slice(0, MAX_ENTRIES);
  writeCache(updated);
}

export function listCachedAnalyses(): Omit<CachedAnalysis, 'result'>[] {
  return readCache().map(({ result: _r, ...meta }) => meta);
}

export function loadCachedAnalysis(id: string): AnalysisResult | null {
  const entry = readCache().find(e => e.id === id);
  return entry?.result ?? null;
}

export function deleteCachedAnalysis(id: string): void {
  writeCache(readCache().filter(e => e.id !== id));
}

export function clearAllCache(): void {
  localStorage.removeItem(CACHE_KEY);
}

/** Returns how many hours until a cached entry expires */
export function expiresIn(entry: Omit<CachedAnalysis, 'result'>): string {
  const msLeft = entry.expires_at - Date.now();
  if (msLeft <= 0) return 'expired';
  const h = Math.round(msLeft / 3600000);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}
