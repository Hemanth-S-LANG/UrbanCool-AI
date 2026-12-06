import React, { useState } from 'react';
import { MainLayout } from './layouts/MainLayout';
import { OverviewPage } from './pages/OverviewPage';
import { HeatmapPage } from './pages/HeatmapPage';
import { VegetationPage } from './pages/VegetationPage';
import { LandCoverPage } from './pages/LandCoverPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import type { Page } from './types';

import { GlobalAnalysisPage } from './pages/GlobalAnalysisPage';

const PAGE_MAP: Record<Page, React.ReactNode> = {
  overview:        <OverviewPage />,
  global:          <GlobalAnalysisPage />,
  heatmap:         <HeatmapPage />,
  vegetation:      <VegetationPage />,
  landcover:       <LandCoverPage />,
  recommendations: <RecommendationsPage />,
  history:         <HistoryPage />,
  settings:        <SettingsPage />,
};

export default function App() {
  const [page, setPage] = useState<Page>('overview');
  return (
    <MainLayout currentPage={page} onNavigate={setPage}>
      {PAGE_MAP[page]}
    </MainLayout>
  );
}
