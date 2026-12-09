import React from 'react';
import { Sidebar } from '../components/Sidebar';
import type { Page, BBox } from '../types';

interface Props {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  globalBBox: BBox | null;
  children: React.ReactNode;
}

export const MainLayout: React.FC<Props> = ({ currentPage, onNavigate, globalBBox, children }) => {
  return (
    <div className="flex h-screen bg-[#0a0f1e] text-white overflow-hidden">
      <Sidebar currentPage={currentPage} onNavigate={onNavigate} globalBBox={globalBBox} />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};
