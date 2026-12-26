import React, { useState } from 'react';
import { MainLayout } from './layouts/MainLayout';
import { OverviewPage } from './pages/OverviewPage';
import { HeatmapPage } from './pages/HeatmapPage';
import { VegetationPage } from './pages/VegetationPage';
import { LandCoverPage } from './pages/LandCoverPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { GlobalAnalysisPage } from './pages/GlobalAnalysisPage';
import { useTheme } from './hooks/useTheme';
import type { Page, BBox, AnalysisResult } from './types';

export default function App() {
  const [page, setPage] = useState<Page>('overview');
  const { theme, toggle } = useTheme();

  // ── Global analysis state ──
  const [globalBBox, setGlobalBBox] = useState<BBox | null>(null);
  const [globalResult, setGlobalResult] = useState<AnalysisResult | null>(null);

  const clearGlobal = () => { setGlobalBBox(null); setGlobalResult(null); };

  return (
    <MainLayout currentPage={page} onNavigate={setPage} globalBBox={globalBBox} theme={theme} onToggleTheme={toggle}>
      {page === 'overview'   && <OverviewPage />}
      {page === 'global'     && (
        <GlobalAnalysisPage
          globalBBox={globalBBox}
          setGlobalBBox={setGlobalBBox}
          globalResult={globalResult}
          setGlobalResult={setGlobalResult}
          clearGlobal={clearGlobal}
        />
      )}
      {page === 'heatmap'    && (
        <HeatmapPage globalResult={globalResult} globalBBox={globalBBox} />
      )}
      {page === 'vegetation' && (
        <VegetationPage globalResult={globalResult} globalBBox={globalBBox} />
      )}
      {page === 'landcover'  && (
        <LandCoverPage globalResult={globalResult} globalBBox={globalBBox} />
      )}
      {page === 'recommendations' && (
        <RecommendationsPage globalResult={globalResult} />
      )}
      {page === 'history'    && <HistoryPage />}
      {page === 'settings'   && <SettingsPage />}
    </MainLayout>
  );
}
