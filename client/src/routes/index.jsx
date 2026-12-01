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
const StudentDashboard = lazy(() => import('../pages/dashboard/StudentDashboard'));
const ParentDashboard = lazy(() => import('../pages/dashboard/ParentDashboard'));
const FacultyDashboard = lazy(() => import('../pages/dashboard/FacultyDashboard'));
const PrincipalDashboard = lazy(() => import('../pages/dashboard/PrincipalDashboard'));
const ChairmanDashboard = lazy(() => import('../pages/dashboard/ChairmanDashboard'));
const ChairmanExecutiveDashboard = lazy(() => import('../pages/chairman/ChairmanExecutiveDashboard'));
const ChairmanAcademicSetupPage = lazy(() => import('../pages/chairman/ChairmanAcademicSetupPage'));
const ChairmanAdmissionsCentre = lazy(() => import('../pages/chairman/ChairmanAdmissionsCentre'));
const ChairmanStudentCentre = lazy(() => import('../pages/chairman/ChairmanStudentCentre'));
const ChairmanFacultyCentre = lazy(() => import('../pages/chairman/ChairmanFacultyCentre'));
const ChairmanAcademicOpsPage = lazy(() => import('../pages/chairman/ChairmanAcademicOpsPage'));
const ChairmanFeeTreasuryPage = lazy(() => import('../pages/chairman/ChairmanFeeTreasuryPage'));
const ChairmanAccountantCentre = lazy(() => import('../pages/chairman/ChairmanAccountantCentre'));
const ChairmanCommunicationCentre = lazy(() => import('../pages/chairman/ChairmanCommunicationCentre'));
const ChairmanComplaintsCentre = lazy(() => import('../pages/chairman/ChairmanComplaintsCentre'));
const ChairmanPublicationsCentre = lazy(() => import('../pages/chairman/ChairmanPublicationsCentre'));
const ChairmanWebsiteControlPage = lazy(() => import('../pages/chairman/ChairmanWebsiteControlPage'));
const ChairmanGovernanceCentre = lazy(() => import('../pages/chairman/ChairmanGovernanceCentre'));
const AcademicYearDashboardPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearDashboardPage'));
const AcademicYearWizardPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearWizardPage'));
const AcademicYearCalendarPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearCalendarPage'));
const AcademicYearConfigPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearConfigPage'));
const AcademicYearTransitionPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearTransitionPage'));
const AcademicYearCompareArchivesPage = lazy(() => import('../pages/chairman/academic-year/AcademicYearCompareArchivesPage'));
const BranchDashboardPage = lazy(() => import('../pages/chairman/branches/BranchDashboardPage'));
const BranchWizardPage = lazy(() => import('../pages/chairman/branches/BranchWizardPage'));
const BranchDetailsPage = lazy(() => import('../pages/chairman/branches/BranchDetailsPage'));
const BranchConfigWorkspacePage = lazy(() => import('../pages/chairman/branches/BranchConfigWorkspacePage'));
const BranchAnalyticsComparePage = lazy(() => import('../pages/chairman/branches/BranchAnalyticsComparePage'));
const PortalExtrasPage = lazy(() => import('../pages/common/PortalExtrasPage'));
const PortalProfileSettingsPage = lazy(() => import('../pages/common/PortalProfileSettingsPage'));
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
            <Route
              path={ROUTES.ADMISSIONS}
              element={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <AdmissionManagementPage />
                </div>
              }
            />
            <Route
              path={ROUTES.LIBRARY}
              element={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <LibraryManagementPage />
                </div>
              }
            />
            <Route
              path="/grievance"
              element={
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <PortalExtrasPage mode="student-complaints" />
                </div>
              }
            />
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
            <Route path={ROUTES.STUDENTS} element={<StudentManagementPage />} />
            <Route path={ROUTES.ACADEMICS} element={<AcademicManagementPage />} />
            <Route path={ROUTES.ADMIN_LIBRARY} element={<LibraryManagementPage />} />
            <Route path="/admin/library/*" element={<LibraryManagementPage />} />
          </Route>

          {/* Chairman / Super Admin Complete College Management Control Centre */}
          <Route element={<DashboardLayout role="chairman" />}>
            <Route path="/dashboard/chairman" element={<ChairmanExecutiveDashboard mode="overview" />} />
            <Route path="/dashboard/chairman/activity" element={<ChairmanExecutiveDashboard mode="activity" />} />
            <Route path="/dashboard/chairman/legacy-overview" element={<ChairmanDashboard />} />

            {/* 2. Complete Academic Year Management System + Master Institution Setup */}
            <Route path="/dashboard/chairman/academic-years" element={<AcademicYearDashboardPage mode="dashboard" />} />
            <Route path="/dashboard/chairman/academic-years/all" element={<AcademicYearDashboardPage mode="all" />} />
            <Route path="/dashboard/chairman/academic-years/create" element={<AcademicYearWizardPage />} />
            <Route path="/dashboard/chairman/academic-years/calendar" element={<AcademicYearCalendarPage mode="calendar" />} />
            <Route path="/dashboard/chairman/academic-years/periods" element={<AcademicYearCalendarPage mode="periods" />} />
            <Route path="/dashboard/chairman/academic-years/admissions-calendar" element={<AcademicYearCalendarPage mode="admissions-calendar" />} />
            <Route path="/dashboard/chairman/academic-years/examinations-calendar" element={<AcademicYearCalendarPage mode="examinations-calendar" />} />
            <Route path="/dashboard/chairman/academic-years/fee-calendar" element={<AcademicYearCalendarPage mode="fee-calendar" />} />
            <Route path="/dashboard/chairman/academic-years/holidays" element={<AcademicYearCalendarPage mode="holidays" />} />
            <Route path="/dashboard/chairman/academic-years/events" element={<AcademicYearCalendarPage mode="events" />} />
            <Route path="/dashboard/chairman/academic-years/configuration" element={<AcademicYearConfigPage />} />
            <Route path="/dashboard/chairman/academic-years/transition" element={<AcademicYearTransitionPage />} />
            <Route path="/dashboard/chairman/academic-years/comparison" element={<AcademicYearCompareArchivesPage mode="comparison" />} />
            <Route path="/dashboard/chairman/academic-years/archives" element={<AcademicYearCompareArchivesPage mode="archives" />} />
            <Route path="/dashboard/chairman/sections" element={<ChairmanAcademicSetupPage mode="sections" />} />

            {/* 2B. Complete Branch Management System (20 Modules + Branch Details 16-Tab View) */}
            <Route path="/dashboard/chairman/branches" element={<BranchDashboardPage mode="dashboard" />} />
            <Route path="/dashboard/chairman/branches/all" element={<BranchDashboardPage mode="all" />} />
            <Route path="/dashboard/chairman/branches/create" element={<BranchWizardPage />} />
            <Route path="/dashboard/chairman/branches/details" element={<BranchDetailsPage />} />
            <Route path="/dashboard/chairman/branches/configuration" element={<BranchConfigWorkspacePage mode="configuration" />} />
            <Route path="/dashboard/chairman/branches/coordinators" element={<BranchConfigWorkspacePage mode="coordinators" />} />
            <Route path="/dashboard/chairman/branches/faculty" element={<BranchConfigWorkspacePage mode="faculty" />} />
            <Route path="/dashboard/chairman/branches/subjects" element={<BranchConfigWorkspacePage mode="subjects" />} />
            <Route path="/dashboard/chairman/branches/sections" element={<BranchConfigWorkspacePage mode="sections" />} />
            <Route path="/dashboard/chairman/branches/capacity" element={<BranchConfigWorkspacePage mode="capacity" />} />
            <Route path="/dashboard/chairman/branches/admissions" element={<BranchConfigWorkspacePage mode="admissions" />} />
            <Route path="/dashboard/chairman/branches/year-mapping" element={<BranchConfigWorkspacePage mode="year-mapping" />} />
            <Route path="/dashboard/chairman/branches/students" element={<BranchAnalyticsComparePage mode="students" />} />
            <Route path="/dashboard/chairman/branches/attendance" element={<BranchAnalyticsComparePage mode="attendance" />} />
            <Route path="/dashboard/chairman/branches/examinations" element={<BranchAnalyticsComparePage mode="examinations" />} />
            <Route path="/dashboard/chairman/branches/fees" element={<BranchAnalyticsComparePage mode="fees" />} />
            <Route path="/dashboard/chairman/branches/comparison" element={<BranchAnalyticsComparePage mode="comparison" />} />
            <Route path="/dashboard/chairman/branches/reports" element={<BranchAnalyticsComparePage mode="reports" />} />
            <Route path="/dashboard/chairman/branches/archived" element={<BranchDashboardPage mode="archived" />} />
            <Route path="/dashboard/chairman/branches/custom-fields" element={<BranchAnalyticsComparePage mode="custom-fields" />} />
            <Route path="/dashboard/chairman/branches/:branchId" element={<BranchDetailsPage />} />

            {/* 3. Admissions Management */}
            <Route path="/dashboard/chairman/admissions/campaigns" element={<ChairmanAdmissionsCentre mode="campaigns" />} />
            <Route path="/dashboard/chairman/admissions/applications" element={<ChairmanAdmissionsCentre mode="applications" />} />
            <Route path="/dashboard/chairman/admissions/approvals" element={<ChairmanAdmissionsCentre mode="approvals" />} />

            {/* 4. Student Management */}
            <Route path="/dashboard/chairman/students" element={<ChairmanStudentCentre mode="all" />} />
            <Route path="/dashboard/chairman/students/add" element={<ChairmanStudentCentre mode="add" />} />
            <Route path="/dashboard/chairman/students/transfers" element={<ChairmanStudentCentre mode="transfers" />} />

            {/* 5. Faculty & Staff Management */}
            <Route path="/dashboard/chairman/faculty" element={<ChairmanFacultyCentre mode="all" />} />
            <Route path="/dashboard/chairman/faculty/add" element={<ChairmanFacultyCentre mode="add" />} />
            <Route path="/dashboard/chairman/faculty/assignments" element={<ChairmanFacultyCentre mode="assignments" />} />

            {/* 6. Academic Operations */}
            <Route path="/dashboard/chairman/academics/subjects" element={<ChairmanAcademicOpsPage mode="subjects" />} />
            <Route path="/dashboard/chairman/academics/timetables" element={<ChairmanAcademicOpsPage mode="timetables" />} />
            <Route path="/dashboard/chairman/academics/classrooms" element={<ChairmanAcademicOpsPage mode="classrooms" />} />
            <Route path="/dashboard/chairman/academics/documents" element={<ChairmanAcademicOpsPage mode="documents" />} />
            <Route path="/dashboard/chairman/timetables" element={<ChairmanAcademicOpsPage mode="timetables" />} />
            <Route path="/dashboard/chairman/documents" element={<ChairmanAcademicOpsPage mode="documents" />} />

            {/* 7. Attendance Management */}
            <Route path="/dashboard/chairman/attendance" element={<AttendanceManagementPage portalMode="principal" defaultTab="daily-overview" />} />
            <Route path="/dashboard/chairman/attendance/corrections" element={<AttendanceManagementPage portalMode="principal" defaultTab="leaves-corrections" />} />
            <Route path="/dashboard/chairman/attendance/reports" element={<AttendanceManagementPage portalMode="principal" defaultTab="shortage" />} />

            {/* 8. Examination & Results */}
            <Route path="/dashboard/chairman/examinations" element={<ExaminationManagementPage portalMode="principal" defaultTab="exam-timetables" />} />
            <Route path="/dashboard/chairman/examinations/create" element={<ExaminationManagementPage portalMode="principal" defaultTab="create" />} />
            <Route path="/dashboard/chairman/examinations/results" element={<MarksManagementPage portalMode="principal" defaultTab="analytics" />} />

            {/* 9. Fee & Financial Management */}
            <Route path="/dashboard/chairman/fees/dashboard" element={<ChairmanFeeTreasuryPage mode="dashboard" />} />
            <Route path="/dashboard/chairman/fees/categories" element={<ChairmanFeeTreasuryPage mode="categories" />} />
            <Route path="/dashboard/chairman/fees/assign" element={<ChairmanFeeTreasuryPage mode="assign" />} />
            <Route path="/dashboard/chairman/fees/transactions" element={<ChairmanFeeTreasuryPage mode="transactions" />} />
            <Route path="/dashboard/chairman/fees/utr" element={<ChairmanFeeTreasuryPage mode="utr" />} />
            <Route path="/dashboard/chairman/fees/dues" element={<ChairmanFeeTreasuryPage mode="dues" />} />
            <Route path="/dashboard/chairman/receipts" element={<ChairmanFeeTreasuryPage mode="transactions" />} />

            {/* 10. Accountant Management */}
            <Route path="/dashboard/chairman/accountants" element={<ChairmanAccountantCentre mode="list" />} />
            <Route path="/dashboard/chairman/accountants/permissions" element={<ChairmanAccountantCentre mode="permissions" />} />
            <Route path="/dashboard/chairman/accountants/activity" element={<ChairmanAccountantCentre mode="activity" />} />

            {/* 11. Communication Centre */}
            <Route path="/dashboard/chairman/communication/circulars" element={<ChairmanCommunicationCentre mode="circulars" />} />
            <Route path="/dashboard/chairman/communication/announcements" element={<ChairmanCommunicationCentre mode="announcements" />} />
            <Route path="/dashboard/chairman/communication/email" element={<ChairmanCommunicationCentre mode="email" />} />
            <Route path="/dashboard/chairman/communication/notifications" element={<ChairmanCommunicationCentre mode="notifications" />} />

            {/* 12. Complaints & Grievances */}
            <Route path="/dashboard/chairman/complaints" element={<ChairmanComplaintsCentre mode="all" />} />
            <Route path="/dashboard/chairman/complaints/unresolved" element={<ChairmanComplaintsCentre mode="unresolved" />} />

            {/* 13. College Publications */}
            <Route path="/dashboard/chairman/publications/toppers" element={<ChairmanPublicationsCentre mode="toppers" />} />
            <Route path="/dashboard/chairman/publications/achievements" element={<ChairmanPublicationsCentre mode="achievements" />} />
            <Route path="/dashboard/chairman/publications/news" element={<ChairmanPublicationsCentre mode="news" />} />
            <Route path="/dashboard/chairman/publications/gallery" element={<ChairmanPublicationsCentre mode="gallery" />} />

            {/* 14. Website Content Management */}
            <Route path="/dashboard/chairman/website/homepage" element={<ChairmanWebsiteControlPage mode="homepage" />} />
            <Route path="/dashboard/chairman/website/college-info" element={<ChairmanWebsiteControlPage mode="college-info" />} />
            <Route path="/dashboard/chairman/website/branches" element={<ChairmanWebsiteControlPage mode="branches" />} />
            <Route path="/dashboard/chairman/website/media-library" element={<ChairmanWebsiteControlPage mode="media-library" />} />
            <Route path="/dashboard/chairman/website/footer" element={<ChairmanWebsiteControlPage mode="footer" />} />
            <Route path="/dashboard/chairman/website/reviews" element={<ChairmanWebsiteControlPage mode="reviews" />} />

            {/* 15. Website Design & Customization */}
            <Route path="/dashboard/chairman/design/theme" element={<ChairmanWebsiteControlPage mode="theme" />} />
            <Route path="/dashboard/chairman/design/login-portal" element={<ChairmanWebsiteControlPage mode="login-portal" />} />

            {/* 16. User Accounts & Permissions */}
            <Route path="/dashboard/chairman/users" element={<ChairmanGovernanceCentre mode="users" />} />
            <Route path="/dashboard/chairman/permissions" element={<ChairmanGovernanceCentre mode="permissions" />} />

            {/* 17. Reports & Analytics */}
            <Route path="/dashboard/chairman/reports" element={<ChairmanGovernanceCentre mode="reports" />} />

            {/* 18. Security & Audit Logs */}
            <Route path="/dashboard/chairman/audit" element={<ChairmanGovernanceCentre mode="audit" />} />

            {/* 19. System Settings & Custom Module Builder */}
            <Route path="/dashboard/chairman/settings/system" element={<ChairmanGovernanceCentre mode="system" />} />
            <Route path="/dashboard/chairman/custom-modules" element={<ChairmanGovernanceCentre mode="custom-builder" />} />
            <Route path="/dashboard/chairman/custom/:slug" element={<ChairmanGovernanceCentre mode="custom-view" />} />

            {/* Super Admin fallback */}
            <Route path="/dashboard/super-admin" element={<ChairmanExecutiveDashboard mode="overview" />} />
            <Route path="/dashboard/chairman/*" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/super-admin/*" element={<SuperAdminDashboard />} />
          </Route>

          {/* Principal Operational Command Center */}
          <Route element={<DashboardLayout role="principal" />}>
            <Route path="/dashboard" element={<PrincipalDashboard />} />
            <Route path="/dashboard/principal" element={<PrincipalDashboard />} />
            <Route path="/dashboard/principal/attendance" element={<AttendanceManagementPage portalMode="principal" defaultTab="daily-overview" />} />
            <Route path="/dashboard/principal/marks" element={<MarksManagementPage portalMode="principal" defaultTab="analytics" />} />
            <Route path="/dashboard/principal/fees" element={<FeeManagementPage />} />
            <Route path="/dashboard/principal/branches" element={<AcademicManagementPage defaultTab="explorer" />} />
            <Route path="/dashboard/principal/faculty" element={<SuperAdminDashboard defaultTab="registrations" />} />
            <Route path="/dashboard/principal/students" element={<StudentManagementPage defaultTab="directory" />} />
            <Route path="/dashboard/principal/admissions" element={<SuperAdminDashboard defaultTab="admissions" />} />
            <Route path="/dashboard/principal/complaints" element={<PortalExtrasPage mode="principal-complaints" />} />
            <Route path="/dashboard/principal/announcements" element={<SuperAdminDashboard defaultTab="publications" />} />
            <Route path="/dashboard/principal/reviews" element={<SuperAdminDashboard defaultTab="reviews" />} />
            <Route path="/dashboard/principal/settings" element={<SuperAdminDashboard defaultTab="settings" />} />
            <Route path="/dashboard/principal/timetables" element={<TimetableManagementPage />} />
            <Route path="/dashboard/principal/documents" element={<AcademicDocumentsPage />} />
            <Route path="/dashboard/principal/*" element={<SuperAdminDashboard />} />
          </Route>

          {/* Student Portal (Digital Campus) */}
          <Route element={<DashboardLayout role="student" />}>
            <Route path="/dashboard/student" element={<StudentDashboard />} />
            <Route path="/dashboard/student/profile" element={<PortalProfileSettingsPage portalMode="student" initialSection="profile" />} />
            <Route path="/dashboard/student/documents" element={<PortalProfileSettingsPage portalMode="student" initialSection="documents" />} />
            <Route path="/dashboard/student/settings" element={<PortalProfileSettingsPage portalMode="student" initialSection="settings" />} />
            <Route path="/dashboard/student/attendance" element={<AttendanceManagementPage portalMode="student" defaultTab="student-portal" />} />
            <Route path="/dashboard/student/marks" element={<MarksManagementPage portalMode="student" defaultTab="student-results" />} />
            <Route path="/dashboard/student/exams" element={<ExaminationManagementPage portalMode="student" defaultTab="exam-timetables" />} />
            <Route path="/dashboard/student/fees" element={<ParentFeePortal />} />
            <Route path="/student/fees" element={<ParentFeePortal />} />
            <Route path="/student/learning-portal" element={<StudentLearningPortal defaultTab="timetable" />} />
            <Route path="/dashboard/student/timetable" element={<StudentLearningPortal defaultTab="timetable" />} />
            <Route path="/student/timetable" element={<StudentLearningPortal defaultTab="timetable" />} />
            <Route path="/dashboard/student/homework" element={<StudentLearningPortal defaultTab="homework" />} />
            <Route path="/student/homework" element={<StudentLearningPortal defaultTab="homework" />} />
            <Route path="/dashboard/student/answersheets" element={<StudentLearningPortal defaultTab="answersheets" />} />
            <Route path="/student/answer-sheets" element={<StudentLearningPortal defaultTab="answersheets" />} />
            <Route path="/dashboard/student/questionpapers" element={<StudentLearningPortal defaultTab="questionpapers" />} />
            <Route path="/dashboard/student/materials" element={<StudentLearningPortal defaultTab="materials" />} />
            <Route path="/dashboard/student/library" element={<LibraryManagementPage defaultPerspective="student" />} />
            <Route path="/student/library" element={<LibraryManagementPage defaultPerspective="student" />} />
            <Route path="/dashboard/student/announcements" element={<PortalExtrasPage mode="parent-announcements" />} />
            <Route path="/dashboard/student/complaints" element={<PortalExtrasPage mode="student-complaints" />} />
            <Route path="/dashboard/student/*" element={<StudentDashboard />} />
          </Route>

          {/* Faculty Portal (Teaching Hub) */}
          <Route element={<DashboardLayout role="faculty" />}>
            <Route path="/dashboard/faculty" element={<FacultyDashboard />} />
            <Route path="/dashboard/faculty/profile" element={<PortalProfileSettingsPage portalMode="faculty" initialSection="profile" />} />
            <Route path="/dashboard/faculty/attendance" element={<AttendanceManagementPage portalMode="faculty" defaultTab="faculty-entry" />} />
            <Route path="/dashboard/faculty/marks" element={<MarksManagementPage portalMode="faculty" defaultTab="faculty-entry" />} />
            <Route path="/dashboard/faculty/exams" element={<ExaminationManagementPage portalMode="faculty" defaultTab="invigilators" />} />
            <Route path="/dashboard/faculty/timetable" element={<TimetableManagementPage defaultTab="grid" />} />
            <Route path="/faculty/timetable" element={<TimetableManagementPage defaultTab="grid" />} />
            <Route path="/dashboard/faculty/homework" element={<FacultyHomeworkPage />} />
            <Route path="/faculty/homework" element={<FacultyHomeworkPage />} />
            <Route path="/dashboard/faculty/performance" element={<PortalExtrasPage mode="faculty-performance" />} />
            <Route path="/dashboard/faculty/announcements" element={<PortalExtrasPage mode="faculty-announcements" />} />
            <Route path="/dashboard/faculty/materials" element={<AcademicDocumentsPage defaultTab="materials" />} />
            <Route path="/faculty/documents" element={<AcademicDocumentsPage defaultTab="answer-sheets" />} />
            <Route path="/dashboard/faculty/library" element={<LibraryManagementPage defaultPerspective="faculty" />} />
            <Route path="/faculty/library" element={<LibraryManagementPage defaultPerspective="faculty" />} />
            <Route path="/dashboard/faculty/*" element={<FacultyDashboard />} />
          </Route>

          {/* Parent Portal (Family Progress View) */}
          <Route element={<DashboardLayout role="parent" />}>
            <Route path="/dashboard/parent" element={<ParentDashboard />} />
            <Route path="/dashboard/parent/profile" element={<PortalProfileSettingsPage portalMode="parent" initialSection="profile" />} />
            <Route path="/dashboard/parent/documents" element={<PortalProfileSettingsPage portalMode="parent" initialSection="documents" />} />
            <Route path="/dashboard/parent/settings" element={<PortalProfileSettingsPage portalMode="parent" initialSection="settings" />} />
            <Route path="/dashboard/parent/attendance" element={<AttendanceManagementPage portalMode="parent" defaultTab="student-portal" />} />
            <Route path="/dashboard/parent/marks" element={<MarksManagementPage portalMode="parent" defaultTab="student-results" />} />
            <Route path="/dashboard/parent/timetable" element={<StudentLearningPortal defaultTab="timetable" />} />
            <Route path="/dashboard/parent/fees" element={<ParentFeePortal />} />
            <Route path="/parent/fees" element={<ParentFeePortal />} />
            <Route path="/dashboard/parent/remarks" element={<PortalExtrasPage mode="parent-remarks" />} />
            <Route path="/dashboard/parent/announcements" element={<PortalExtrasPage mode="parent-announcements" />} />
            <Route path="/dashboard/parent/complaints" element={<PortalExtrasPage mode="parent-complaints" />} />
            <Route path="/dashboard/parent/*" element={<ParentDashboard />} />
          </Route>

          {/* Accountant Portal (Treasury & Daily Ledgers) */}
          <Route element={<DashboardLayout role="accountant" />}>
            <Route path="/accountant" element={<AccountantDashboard />} />
            <Route path="/accountant/dashboard" element={<AccountantDashboard />} />
            <Route path="/accountant/fees" element={<AccountantDashboard />} />
            <Route path="/dashboard/accountant" element={<AccountantDashboard defaultTab="verification" />} />
            <Route path="/dashboard/accountant/verification" element={<AccountantDashboard defaultTab="verification" />} />
            <Route path="/dashboard/accountant/settings" element={<PortalProfileSettingsPage portalMode="accountant" initialSection="settings" />} />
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
