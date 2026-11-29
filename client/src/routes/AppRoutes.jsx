import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import LoadingSpinner from '../components/common/LoadingSpinner';

// Development verification screen for Stage 01 - Part 01
const DevelopmentScreen = lazy(() => import('../pages/development/DevelopmentScreen'));

export const AppRoutes = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white">
          <LoadingSpinner text="Bootstrapping development environment..." />
        </div>
      }
    >
      <Routes>
        {/* Stage 01 Part 01 Development Screen */}
        <Route path="/" element={<DevelopmentScreen />} />

        {/* Fallback to development screen in this stage */}
        <Route path="*" element={<DevelopmentScreen />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
