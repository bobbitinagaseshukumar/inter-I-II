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
const HomePage = lazy(() => import('../pages/public/HomePage'));
const DevelopmentScreen = lazy(() => import('../pages/development/DevelopmentScreen'));
const DesignSystemPreview = lazy(() => import('../pages/development/DesignSystemPreview'));
const LayoutPreview = lazy(() => import('../pages/development/LayoutPreview'));
const ComponentPreviewLab = lazy(() => import('../pages/development/ComponentPreviewLab'));
const AnalyticsPreviewLab = lazy(() => import('../pages/development/AnalyticsPreviewLab'));
const SearchNavigationPreviewLab = lazy(() => import('../pages/development/SearchNavigationPreviewLab'));
const ResponsiveAuditLab = lazy(() => import('../pages/development/ResponsiveAuditLab'));
const MotionPreviewLab = lazy(() => import('../pages/development/MotionPreviewLab'));
const TimetableManagementPage = lazy(() => import('../pages/timetable/TimetableManagementPage'));
const AcademicDocumentsPage = lazy(() => import('../pages/documents/AcademicDocumentsPage'));
const FacultyHomeworkPage = lazy(() => import('../pages/faculty/FacultyHomeworkPage'));
const StudentLearningPortal = lazy(() => import('../pages/student/StudentLearningPortal'));
const AttendanceManagementPage = lazy(() => import('../pages/attendance/AttendanceManagementPage'));
const MarksManagementPage = lazy(() => import('../pages/marks/MarksManagementPage'));
const ExaminationManagementPage = lazy(() => import('../pages/examinations/ExaminationManagementPage'));
const FeeManagementPage = lazy(() => import('../pages/fees/FeeManagementPage'));
const AdmissionManagementPage = lazy(() => import('../pages/admissions/AdmissionManagementPage'));
const StudentManagementPage = lazy(() => import('../pages/students/StudentManagementPage'));
const AcademicManagementPage = lazy(() => import('../pages/academics/AcademicManagementPage'));
const LibraryManagementPage = lazy(() => import('../pages/library/LibraryManagementPage'));
const SuperAdminDashboard = lazy(() => import('../pages/superadmin/SuperAdminDashboard'));
const AccountantDashboard = lazy(() => import('../pages/accountant/AccountantDashboard'));
const ParentFeePortal = lazy(() => import('../pages/parent/ParentFeePortal'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('../pages/auth/VerifyEmailPage'));
const NotFoundPage = lazy(() => import('./NotFoundPage'));

export const AppRouter = () => {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<FullPageLoader message="Initializing frontend route components..." />}>
        <Routes>
          {/* Public College Website Shell (Root '/' and official public pages) */}
          <Route element={<PublicLayout />}>
            <Route path={ROUTES.ROOT} element={<HomePage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/about" element={<HomePage />} />
            <Route path="/branches" element={<HomePage />} />
            <Route path="/facilities" element={<HomePage />} />
            <Route path="/contact" element={<HomePage />} />
          </Route>

          {/* Development Dashboard (Developer Diagnostics & Lab Previews) */}
          <Route element={<DevelopmentLayout />}>
            <Route path={ROUTES.DEVELOPMENT} element={<DevelopmentScreen />} />
            <Route path={ROUTES.DESIGN_SYSTEM} element={<DesignSystemPreview />} />
            <Route path={ROUTES.LAYOUT_PREVIEW} element={<LayoutPreview />} />
            <Route path={ROUTES.COMPONENT_LAB} element={<ComponentPreviewLab />} />
            <Route path={ROUTES.ANALYTICS_LAB} element={<AnalyticsPreviewLab />} />
            <Route path={ROUTES.SEARCH_NAV_LAB} element={<SearchNavigationPreviewLab />} />
            <Route path={ROUTES.RESPONSIVE_LAB} element={<ResponsiveAuditLab />} />
            <Route path={ROUTES.MOTION_LAB} element={<MotionPreviewLab />} />
            <Route path={ROUTES.TIMETABLE} element={<TimetableManagementPage />} />
            <Route path="/academic-documents" element={<AcademicDocumentsPage />} />
            <Route path="/homework" element={<FacultyHomeworkPage />} />
            <Route path={ROUTES.ATTENDANCE} element={<AttendanceManagementPage />} />
            <Route path={ROUTES.MARKS} element={<MarksManagementPage />} />
            <Route path={ROUTES.EXAMINATIONS} element={<ExaminationManagementPage />} />
            <Route path={ROUTES.FEES} element={<FeeManagementPage />} />
            <Route path={ROUTES.ADMISSIONS} element={<AdmissionManagementPage />} />
            <Route path={ROUTES.STUDENTS} element={<StudentManagementPage />} />
            <Route path={ROUTES.ACADEMICS} element={<AcademicManagementPage />} />
            <Route path={ROUTES.LIBRARY} element={<LibraryManagementPage />} />
            <Route path={ROUTES.ADMIN_LIBRARY} element={<LibraryManagementPage />} />
            <Route path="/student/library" element={<LibraryManagementPage />} />
            <Route path="/faculty/library" element={<LibraryManagementPage />} />
            <Route path="/admin/library/*" element={<LibraryManagementPage />} />
          </Route>

          {/* Chairman / Super Admin Command Center */}
          <Route element={<DashboardLayout role="chairman" />}>
            <Route path="/dashboard/chairman" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/super-admin" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/chairman/*" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/super-admin/*" element={<SuperAdminDashboard />} />
          </Route>

          {/* Principal Command Center */}
          <Route element={<DashboardLayout role="principal" />}>
            <Route path="/dashboard" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/principal" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/principal/fees" element={<FeeManagementPage />} />
            <Route path="/dashboard/principal/*" element={<SuperAdminDashboard />} />
          </Route>

          <Route element={<DashboardLayout role="student" />}>
            <Route path="/dashboard/student" element={<StudentLearningPortal />} />
            <Route path="/dashboard/student/fees" element={<ParentFeePortal />} />
            <Route path="/student/fees" element={<ParentFeePortal />} />
            <Route path="/student/learning-portal" element={<StudentLearningPortal />} />
            <Route path="/student/timetable" element={<StudentLearningPortal />} />
            <Route path="/student/homework" element={<StudentLearningPortal />} />
            <Route path="/student/answer-sheets" element={<StudentLearningPortal />} />
            <Route path="/dashboard/student/*" element={<StudentLearningPortal />} />
          </Route>

          <Route element={<DashboardLayout role="faculty" />}>
            <Route path="/dashboard/faculty" element={<FacultyHomeworkPage />} />
            <Route path="/faculty/homework" element={<FacultyHomeworkPage />} />
            <Route path="/faculty/timetable" element={<TimetableManagementPage />} />
            <Route path="/faculty/documents" element={<AcademicDocumentsPage />} />
            <Route path="/dashboard/faculty/*" element={<FacultyHomeworkPage />} />
          </Route>

          <Route element={<DashboardLayout role="parent" />}>
            <Route path="/dashboard/parent" element={<ParentFeePortal />} />
            <Route path="/parent/fees" element={<ParentFeePortal />} />
            <Route path="/dashboard/parent/*" element={<ParentFeePortal />} />
          </Route>

          <Route element={<DashboardLayout role="accountant" />}>
            <Route path="/accountant" element={<AccountantDashboard />} />
            <Route path="/accountant/dashboard" element={<AccountantDashboard />} />
            <Route path="/accountant/fees" element={<AccountantDashboard />} />
            <Route path="/dashboard/accountant" element={<AccountantDashboard />} />
            <Route path="/dashboard/accountant/*" element={<AccountantDashboard />} />
            <Route path="/accountant/*" element={<AccountantDashboard />} />
          </Route>

          <Route element={<DashboardLayout role="librarian" />}>
            <Route path="/dashboard/librarian" element={<LibraryManagementPage />} />
            <Route path="/dashboard/librarian/*" element={<LibraryManagementPage />} />
          </Route>

          {/* Dedicated Full-Screen Immersive Authentication */}
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />

          {/* Ancillary Authentication Flows */}
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
            <Route path={ROUTES.VERIFY_EMAIL} element={<VerifyEmailPage />} />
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
