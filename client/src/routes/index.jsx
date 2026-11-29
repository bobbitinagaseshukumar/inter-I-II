import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './routePaths';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { FullPageLoader } from '../components/common/Loader/Loader';
import DevelopmentLayout from '../layouts/DevelopmentLayout';
import PublicLayout from '../layouts/PublicLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import AuthLayout from '../layouts/AuthLayout';
import MinimalLayout from '../layouts/MinimalLayout';

// Lazy-loaded views
const DevelopmentScreen = lazy(() => import('../pages/development/DevelopmentScreen'));
const DesignSystemPreview = lazy(() => import('../pages/development/DesignSystemPreview'));
const LayoutPreview = lazy(() => import('../pages/development/LayoutPreview'));
const ComponentPreviewLab = lazy(() => import('../pages/development/ComponentPreviewLab'));
const AnalyticsPreviewLab = lazy(() => import('../pages/development/AnalyticsPreviewLab'));
const SearchNavigationPreviewLab = lazy(() => import('../pages/development/SearchNavigationPreviewLab'));
const ResponsiveAuditLab = lazy(() => import('../pages/development/ResponsiveAuditLab'));
const MotionPreviewLab = lazy(() => import('../pages/development/MotionPreviewLab'));
const TimetableManagementPage = lazy(() => import('../pages/timetable/TimetableManagementPage'));
const AttendanceManagementPage = lazy(() => import('../pages/attendance/AttendanceManagementPage'));
const MarksManagementPage = lazy(() => import('../pages/marks/MarksManagementPage'));
const ExaminationManagementPage = lazy(() => import('../pages/examinations/ExaminationManagementPage'));
const FeeManagementPage = lazy(() => import('../pages/fees/FeeManagementPage'));
const AdmissionManagementPage = lazy(() => import('../pages/admissions/AdmissionManagementPage'));
const StudentManagementPage = lazy(() => import('../pages/students/StudentManagementPage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const NotFoundPage = lazy(() => import('./NotFoundPage'));

export const AppRouter = () => {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<FullPageLoader message="Initializing frontend route components..." />}>
        <Routes>
          {/* Development Dashboard (Default in Stage 01 & Stage 02 previews) */}
          <Route element={<DevelopmentLayout />}>
            <Route path={ROUTES.ROOT} element={<DevelopmentScreen />} />
            <Route path={ROUTES.DEVELOPMENT} element={<DevelopmentScreen />} />
            <Route path={ROUTES.DESIGN_SYSTEM} element={<DesignSystemPreview />} />
            <Route path={ROUTES.LAYOUT_PREVIEW} element={<LayoutPreview />} />
            <Route path={ROUTES.COMPONENT_LAB} element={<ComponentPreviewLab />} />
            <Route path={ROUTES.ANALYTICS_LAB} element={<AnalyticsPreviewLab />} />
            <Route path={ROUTES.SEARCH_NAV_LAB} element={<SearchNavigationPreviewLab />} />
            <Route path={ROUTES.RESPONSIVE_LAB} element={<ResponsiveAuditLab />} />
            <Route path={ROUTES.MOTION_LAB} element={<MotionPreviewLab />} />
            <Route path={ROUTES.TIMETABLE} element={<TimetableManagementPage />} />
            <Route path={ROUTES.ATTENDANCE} element={<AttendanceManagementPage />} />
            <Route path={ROUTES.MARKS} element={<MarksManagementPage />} />
            <Route path={ROUTES.EXAMINATIONS} element={<ExaminationManagementPage />} />
            <Route path={ROUTES.FEES} element={<FeeManagementPage />} />
            <Route path={ROUTES.ADMISSIONS} element={<AdmissionManagementPage />} />
            <Route path={ROUTES.STUDENTS} element={<StudentManagementPage />} />
          </Route>

          {/* Public Website Shell Namespace */}
          <Route element={<PublicLayout />}>
            <Route path="/home" element={<LayoutPreview />} />
            <Route path="/about" element={<LayoutPreview />} />
            <Route path="/branches" element={<LayoutPreview />} />
            <Route path="/facilities" element={<LayoutPreview />} />
            <Route path="/contact" element={<LayoutPreview />} />
          </Route>

          {/* Authenticated Dashboard Shell Namespace */}
          <Route element={<DashboardLayout role="principal" />}>
            <Route path="/dashboard" element={<LayoutPreview />} />
            <Route path="/dashboard/principal" element={<LayoutPreview />} />
            <Route path="/dashboard/principal/*" element={<LayoutPreview />} />
          </Route>

          <Route element={<DashboardLayout role="student" />}>
            <Route path="/dashboard/student" element={<LayoutPreview />} />
            <Route path="/dashboard/student/*" element={<LayoutPreview />} />
          </Route>

          <Route element={<DashboardLayout role="faculty" />}>
            <Route path="/dashboard/faculty" element={<LayoutPreview />} />
            <Route path="/dashboard/faculty/*" element={<LayoutPreview />} />
          </Route>

          <Route element={<DashboardLayout role="parent" />}>
            <Route path="/dashboard/parent" element={<LayoutPreview />} />
            <Route path="/dashboard/parent/*" element={<LayoutPreview />} />
          </Route>

          {/* Authentication Namespace */}
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          </Route>

          {/* Standalone / Minimal Layout Namespace */}
          <Route element={<MinimalLayout />}>
            {/* Catch-all 404 handler */}
            <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
};

export default AppRouter;
