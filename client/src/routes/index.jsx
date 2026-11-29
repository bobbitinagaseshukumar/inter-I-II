import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './routePaths';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { FullPageLoader } from '../components/common/Loader/Loader';
import DevelopmentLayout from '../layouts/DevelopmentLayout';
import AuthLayout from '../layouts/AuthLayout';

// Lazy-loaded views
const DevelopmentScreen = lazy(() => import('../pages/development/DevelopmentScreen'));
const DesignSystemPreview = lazy(() => import('../pages/development/DesignSystemPreview'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const NotFoundPage = lazy(() => import('./NotFoundPage'));

export const AppRouter = () => {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<FullPageLoader message="Initializing frontend route components..." />}>
        <Routes>
          {/* Development Dashboard (Default in Stage 01) */}
          <Route element={<DevelopmentLayout />}>
            <Route path={ROUTES.ROOT} element={<DevelopmentScreen />} />
            <Route path={ROUTES.DEVELOPMENT} element={<DevelopmentScreen />} />
            <Route path={ROUTES.DESIGN_SYSTEM} element={<DesignSystemPreview />} />
          </Route>

          {/* Authentication Namespace */}
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          </Route>

          {/* Catch-all 404 handler */}
          <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
};

export default AppRouter;
