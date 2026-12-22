import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from './routePaths';
import { RouteErrorBoundary } from './RouteErrorBoundary';
import { FullPageLoader } from '../components/common/Loader/Loader';
import PublicLayout from '../layouts/PublicLayout';

const DevelopmentLayout = lazy(() => import('../layouts/DevelopmentLayout'));
const DashboardLayout = lazy(() => import('../layouts/DashboardLayout'));
const AuthLayout = lazy(() => import('../layouts/AuthLayout'));
const MinimalLayout = lazy(() => import('../layouts/MinimalLayout'));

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
const CmsOverviewPagesBuilderWorkspace = lazy(() => import('../pages/chairman/cms/CmsOverviewPagesBuilderWorkspace'));
const CmsMediaGalleryBranchesWorkspace = lazy(() => import('../pages/chairman/cms/CmsMediaGalleryBranchesWorkspace'));
const CmsNavSeoEnquiriesWorkspace = lazy(() => import('../pages/chairman/cms/CmsNavSeoEnquiriesWorkspace'));
const ControlCenterOverviewPage = lazy(() => import('../pages/admin/control-center/ControlCenterOverviewPage'));
const ControlCenterApprovalsAlertsPage = lazy(() => import('../pages/admin/control-center/ControlCenterApprovalsAlertsPage'));
const ControlCenterAnalyticsReportsPage = lazy(() => import('../pages/admin/control-center/ControlCenterAnalyticsReportsPage'));
const CmsDynamicPage = lazy(() => import('../pages/public/PublicCmsSitePages'));
const PublicBranchesPage = lazy(() => import('../pages/public/PublicBranchesFacultyPages').then((m) => ({ default: m.PublicBranchesPage })));
const PublicBranchDetailPage = lazy(() => import('../pages/public/PublicBranchesFacultyPages').then((m) => ({ default: m.PublicBranchDetailPage })));
const PublicFacultyDirectoryPage = lazy(() => import('../pages/public/PublicBranchesFacultyPages').then((m) => ({ default: m.PublicFacultyDirectoryPage })));
const PublicFacultyDetailPage = lazy(() => import('../pages/public/PublicBranchesFacultyPages').then((m) => ({ default: m.PublicFacultyDetailPage })));
const PublicEventsNewsPage = lazy(() => import('../pages/public/PublicMediaContactPages').then((m) => ({ default: m.PublicEventsNewsPage })));
const PublicGalleryPage = lazy(() => import('../pages/public/PublicMediaContactPages').then((m) => ({ default: m.PublicGalleryPage })));
const PublicDownloadsPage = lazy(() => import('../pages/public/PublicMediaContactPages').then((m) => ({ default: m.PublicDownloadsPage })));
const PublicContactPage = lazy(() => import('../pages/public/PublicMediaContactPages').then((m) => ({ default: m.PublicContactPage })));
const PublicCircularsPage = lazy(() => import('../pages/public/PublicFaqAndCircularsPages').then((m) => ({ default: m.PublicCircularsPage })));
const PublicFaqPage = lazy(() => import('../pages/public/PublicFaqAndCircularsPages').then((m) => ({ default: m.PublicFaqPage })));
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
const SectionDashboardPage = lazy(() => import('../pages/chairman/sections/SectionDashboardPage'));
const SectionWizardPage = lazy(() => import('../pages/chairman/sections/SectionWizardPage'));
const SectionDetailsPage = lazy(() => import('../pages/chairman/sections/SectionDetailsPage'));
const SectionOpsWorkspacePage = lazy(() => import('../pages/chairman/sections/SectionOpsWorkspacePage'));
const AdmissionDashboardPage = lazy(() => import('../pages/chairman/admissions/AdmissionDashboardPage'));
const AdmissionPublishWizardPage = lazy(() => import('../pages/chairman/admissions/AdmissionPublishWizardPage'));
const AdmissionApplicationsWorkspacePage = lazy(() => import('../pages/chairman/admissions/AdmissionApplicationsWorkspacePage'));
const AdmissionVerificationReviewPage = lazy(() => import('../pages/chairman/admissions/AdmissionVerificationReviewPage'));
const AdmissionOpsReportsPage = lazy(() => import('../pages/chairman/admissions/AdmissionOpsReportsPage'));
const PublicAdmissionsPortalPage = lazy(() => import('../pages/public/PublicAdmissionsPortalPage'));
const StudentDashboardDirectoryPage = lazy(() => import('../pages/chairman/students/StudentDashboardDirectoryPage'));
const StudentRegistrationWizardPage = lazy(() => import('../pages/chairman/students/StudentRegistrationWizardPage'));
const StudentProfilePage = lazy(() => import('../pages/chairman/students/StudentProfilePage'));
const StudentAcademicOpsPage = lazy(() => import('../pages/chairman/students/StudentAcademicOpsPage'));
const StudentServicesGovernancePage = lazy(() => import('../pages/chairman/students/StudentServicesGovernancePage'));
const FacultyDashboardDirectoryPage = lazy(() => import('../pages/chairman/faculty/FacultyDashboardDirectoryPage'));
const FacultyRegistrationWizardPage = lazy(() => import('../pages/chairman/faculty/FacultyRegistrationWizardPage'));
const FacultyProfilePage = lazy(() => import('../pages/chairman/faculty/FacultyProfilePage'));
const FacultyAssignmentsWorkloadPage = lazy(() => import('../pages/chairman/faculty/FacultyAssignmentsWorkloadPage'));
const FacultyOpsGovPage = lazy(() => import('../pages/chairman/faculty/FacultyOpsGovPage'));
const TimetableDashboardGridPage = lazy(() => import('../pages/chairman/timetable/TimetableDashboardGridPage'));
const TimetableBuilderSchedulerPage = lazy(() => import('../pages/chairman/timetable/TimetableBuilderSchedulerPage'));
const TimetableInfraSetupPage = lazy(() => import('../pages/chairman/timetable/TimetableInfraSetupPage'));
const TimetableOpsGovPage = lazy(() => import('../pages/chairman/timetable/TimetableOpsGovPage'));
const TimetableResourcesAvailPage = lazy(() => import('../pages/chairman/timetable/TimetableResourcesAvailPage'));
const TimetableChangeApprovalPage = lazy(() => import('../pages/chairman/timetable/TimetableChangeApprovalPage'));
const PortalTimetableViewer = lazy(() => import('../pages/timetable/PortalTimetableViewer'));
const PortalAcademicOverviewPage = lazy(() => import('../pages/portal/PortalAcademicOverviewPage'));
const PortalNotificationCenterPage = lazy(() => import('../pages/portal/PortalNotificationCenterPage'));
const PortalChildrenOverviewPage = lazy(() => import('../pages/portal/PortalChildrenOverviewPage'));
const AttendanceDashboardStudentsPage = lazy(() => import('../pages/chairman/attendance/AttendanceDashboardStudentsPage'));
const AttendanceMarkingWorkspacesPage = lazy(() => import('../pages/chairman/attendance/AttendanceMarkingWorkspacesPage'));
const AttendanceFacultyLeavePage = lazy(() => import('../pages/chairman/attendance/AttendanceFacultyLeavePage'));
const AttendanceGovernanceOpsPage = lazy(() => import('../pages/chairman/attendance/AttendanceGovernanceOpsPage'));
const AttendanceBiometricDevicesPage = lazy(() => import('../pages/chairman/attendance/AttendanceBiometricDevicesPage'));
const PortalAttendanceViewer = lazy(() => import('../pages/attendance/PortalAttendanceViewer'));
const LeaveOverviewPoliciesPage = lazy(() => import('../pages/chairman/leaves/LeaveOverviewPoliciesPage'));
const LeaveRequestsApprovalsPage = lazy(() => import('../pages/chairman/leaves/LeaveRequestsApprovalsPage'));
const LeavePermOdCancelPage = lazy(() => import('../pages/chairman/leaves/LeavePermOdCancelPage'));
const LeaveHolidayReportsGovPage = lazy(() => import('../pages/chairman/leaves/LeaveHolidayReportsGovPage'));
const PortalLeaveWorkspace = lazy(() => import('../pages/leaves/PortalLeaveWorkspace'));
const ClassroomDashboardClassesPage = lazy(() => import('../pages/chairman/classroom/ClassroomDashboardClassesPage'));
const ClassroomWorkAssignmentsPage = lazy(() => import('../pages/chairman/classroom/ClassroomWorkAssignmentsPage'));
const ClassroomSubmissionsEvalPage = lazy(() => import('../pages/chairman/classroom/ClassroomSubmissionsEvalPage'));
const ClassroomMaterialsMediaPage = lazy(() => import('../pages/chairman/classroom/ClassroomMaterialsMediaPage'));
const ClassroomPracticalProjectsPage = lazy(() => import('../pages/chairman/classroom/ClassroomPracticalProjectsPage'));
const ClassroomCommDoubtsGovPage = lazy(() => import('../pages/chairman/classroom/ClassroomCommDoubtsGovPage'));
const PortalDigitalClassroom = lazy(() => import('../pages/classroom/PortalDigitalClassroom'));
const CommOverviewMessagingPage = lazy(() => import('../pages/chairman/communication/CommOverviewMessagingPage'));
const CommCircularsNoticesPage = lazy(() => import('../pages/chairman/communication/CommCircularsNoticesPage'));
const CommStakeholderChannelsPage = lazy(() => import('../pages/chairman/communication/CommStakeholderChannelsPage'));
const CommComplaintsFeedbackPage = lazy(() => import('../pages/chairman/communication/CommComplaintsFeedbackPage'));
const CommAppointmentsPtmsPage = lazy(() => import('../pages/chairman/communication/CommAppointmentsPtmsPage'));
const CommEmailReportsGovPage = lazy(() => import('../pages/chairman/communication/CommEmailReportsGovPage'));
const PortalCommunicationWorkspace = lazy(() => import('../pages/communication/PortalCommunicationWorkspace'));
const EventsDashboardPlannerPage = lazy(() => import('../pages/chairman/events/EventsDashboardPlannerPage'));
const EventsRegVenuesTasksPage = lazy(() => import('../pages/chairman/events/EventsRegVenuesTasksPage'));
const EventsProgramsClubsPage = lazy(() => import('../pages/chairman/events/EventsProgramsClubsPage'));
const EventsAttResultsCertGalleryPage = lazy(() => import('../pages/chairman/events/EventsAttResultsCertGalleryPage'));
const EventsFinanceReportsGovPage = lazy(() => import('../pages/chairman/events/EventsFinanceReportsGovPage'));
const LibOverviewSettingsPage = lazy(() => import('../pages/chairman/library/LibOverviewSettingsPage'));
const LibCatalogTaxonomiesPage = lazy(() => import('../pages/chairman/library/LibCatalogTaxonomiesPage'));
const LibInventoryCopiesPage = lazy(() => import('../pages/chairman/library/LibInventoryCopiesPage'));
const LibCirculationDeskPage = lazy(() => import('../pages/chairman/library/LibCirculationDeskPage'));
const LibReservationsOverdueFinesPage = lazy(() => import('../pages/chairman/library/LibReservationsOverdueFinesPage'));
const LibMembersDigitalAttendancePage = lazy(() => import('../pages/chairman/library/LibMembersDigitalAttendancePage'));
const PortalLibraryWorkspace = lazy(() => import('../pages/library/PortalLibraryWorkspace'));
const TransOverviewSettingsPage = lazy(() => import('../pages/chairman/transport/TransOverviewSettingsPage'));
const TransVehiclesDocsPage = lazy(() => import('../pages/chairman/transport/TransVehiclesDocsPage'));
const TransDriversStaffRoutesPage = lazy(() => import('../pages/chairman/transport/TransDriversStaffRoutesPage'));
const TransAppsCapacityFeesPage = lazy(() => import('../pages/chairman/transport/TransAppsCapacityFeesPage'));
const TransTripsMaintFuelComplaintsPage = lazy(() => import('../pages/chairman/transport/TransTripsMaintFuelComplaintsPage'));
const PortalTransportWorkspace = lazy(() => import('../pages/transport/PortalTransportWorkspace'));
const HostelOverviewSettingsPage = lazy(() => import('../pages/chairman/hostel/HostelOverviewSettingsPage'));
const HostelInfraRoomsBedsPage = lazy(() => import('../pages/chairman/hostel/HostelInfraRoomsBedsPage'));
const HostelAppsAllocTransferVacatePage = lazy(() => import('../pages/chairman/hostel/HostelAppsAllocTransferVacatePage'));
const HostelStaffAttOutpassVisitorPage = lazy(() => import('../pages/chairman/hostel/HostelStaffAttOutpassVisitorPage'));
const HostelMessFeesSafetyPage = lazy(() => import('../pages/chairman/hostel/HostelMessFeesSafetyPage'));
const PortalHostelWorkspace = lazy(() => import('../pages/hostel/PortalHostelWorkspace'));
const InvOverviewSettingsPage = lazy(() => import('../pages/chairman/inventory/InvOverviewSettingsPage'));
const InvCategoriesLocationsAssetsPage = lazy(() => import('../pages/chairman/inventory/InvCategoriesLocationsAssetsPage'));
const InvStockMovementsQrPage = lazy(() => import('../pages/chairman/inventory/InvStockMovementsQrPage'));
const InvProcurementVendorsInvoicesPage = lazy(() => import('../pages/chairman/inventory/InvProcurementVendorsInvoicesPage'));
const InvMaintOpsSpecializedPage = lazy(() => import('../pages/chairman/inventory/InvMaintOpsSpecializedPage'));
const PortalInventoryWorkspace = lazy(() => import('../pages/inventory/PortalInventoryWorkspace'));
const HrOverviewSettingsReportsPage = lazy(() => import('../pages/chairman/hr/HrOverviewSettingsReportsPage'));
const HrDirectoryProfilesOrgPage = lazy(() => import('../pages/chairman/hr/HrDirectoryProfilesOrgPage'));
const HrRecruitmentOnboardingContractsPage = lazy(() => import('../pages/chairman/hr/HrRecruitmentOnboardingContractsPage'));
const HrDocsAccountsTransfersSalaryPage = lazy(() => import('../pages/chairman/hr/HrDocsAccountsTransfersSalaryPage'));
const HrAttLeaveWorkPerfExitPage = lazy(() => import('../pages/chairman/hr/HrAttLeaveWorkPerfExitPage'));
const PortalHrWorkspace = lazy(() => import('../pages/hr/PortalHrWorkspace'));
const PortalEventsWorkspace = lazy(() => import('../pages/events/PortalEventsWorkspace'));
const ExamDashboardPlanningPage = lazy(() => import('../pages/chairman/examination/ExamDashboardPlanningPage'));
const ExamRegistrationHallOpsPage = lazy(() => import('../pages/chairman/examination/ExamRegistrationHallOpsPage'));
const ExamMarksEntryWorkflowPage = lazy(() => import('../pages/chairman/examination/ExamMarksEntryWorkflowPage'));
const ExamResultsAnalyticsGovPage = lazy(() => import('../pages/chairman/examination/ExamResultsAnalyticsGovPage'));
const PortalResultsViewer = lazy(() => import('../pages/examinations/PortalResultsViewer'));
const FeeOverviewStructuresPage = lazy(() => import('../pages/chairman/fees/FeeOverviewStructuresPage'));
const FeeAgreementsInstallmentsPage = lazy(() => import('../pages/chairman/fees/FeeAgreementsInstallmentsPage'));
const FeePaymentsCashTreasuryPage = lazy(() => import('../pages/chairman/fees/FeePaymentsCashTreasuryPage'));
const FeeAdjustmentsGovReportsPage = lazy(() => import('../pages/chairman/fees/FeeAdjustmentsGovReportsPage'));
const PortalFeePaymentViewer = lazy(() => import('../pages/fees/PortalFeePaymentViewer'));
const ExpenseDashboardCategoriesPage = lazy(() => import('../pages/chairman/expenses/ExpenseDashboardCategoriesPage'));
const ExpenseRequestsApprovalsPage = lazy(() => import('../pages/chairman/expenses/ExpenseRequestsApprovalsPage'));
const ExpenseVendorsProcurementPage = lazy(() => import('../pages/chairman/expenses/ExpenseVendorsProcurementPage'));
const ExpenseLedgerGovReportsPage = lazy(() => import('../pages/chairman/expenses/ExpenseLedgerGovReportsPage'));
const PortalExtrasPage = lazy(() => import('../pages/common/PortalExtrasPage'));
const PortalProfileSettingsPage = lazy(() => import('../pages/common/PortalProfileSettingsPage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('../pages/auth/VerifyEmailPage'));
const AcceptInvitationPage = lazy(() => import('../pages/auth/AcceptInvitationPage'));
const SystemAdminOverviewPage = lazy(() => import('../pages/admin/system/SystemAdminOverviewPage'));
const SystemAdminInstitutionBrandingPage = lazy(() => import('../pages/admin/system/SystemAdminInstitutionBrandingPage'));
const SystemAdminUsersAccessPage = lazy(() => import('../pages/admin/system/SystemAdminUsersAccessPage'));
const SystemAdminInfraGovernancePage = lazy(() => import('../pages/admin/system/SystemAdminInfraGovernancePage'));
const NotificationOverviewCenterPage = lazy(() => import('../pages/admin/notifications/NotificationOverviewCenterPage'));
const NotificationComposerTemplatesPage = lazy(() => import('../pages/admin/notifications/NotificationComposerTemplatesPage'));
const NotificationRulesRemindersPage = lazy(() => import('../pages/admin/notifications/NotificationRulesRemindersPage'));
const NotificationJobsAutomationPage = lazy(() => import('../pages/admin/notifications/NotificationJobsAutomationPage'));
const SecurityOverviewPoliciesPage = lazy(() => import('../pages/admin/security/SecurityOverviewPoliciesPage'));
const SecuritySessionsAccessAuditPage = lazy(() => import('../pages/admin/security/SecuritySessionsAccessAuditPage'));
const SecurityIncidentsVulnsPage = lazy(() => import('../pages/admin/security/SecurityIncidentsVulnsPage'));
const SecurityBackupRecoveryReportsPage = lazy(() => import('../pages/admin/security/SecurityBackupRecoveryReportsPage'));
const HomepageOverviewPage = lazy(() => import('../pages/chairman/cms/homepage/HomepageOverviewPage'));
const HomepageSectionManagerPage = lazy(() => import('../pages/chairman/cms/homepage/HomepageSectionManagerPage'));
const HomepageSectionEditorPage = lazy(() => import('../pages/chairman/cms/homepage/HomepageSectionEditorPage'));
const HomepagePreviewPage = lazy(() => import('../pages/chairman/cms/homepage/HomepagePreviewPage'));
const HomepageVersionsHistoryPage = lazy(() => import('../pages/chairman/cms/homepage/HomepageVersionsHistoryPage'));
const GlobalAppearanceEditorPage = lazy(() => import('../pages/chairman/cms/homepage/GlobalAppearanceEditorPage'));
const FooterEditorPage = lazy(() => import('../pages/chairman/cms/homepage/FooterEditorPage'));
const MediaOverviewPage = lazy(() => import('../pages/chairman/cms/media/MediaOverviewPage'));
const MediaGalleryBrowserPage = lazy(() => import('../pages/chairman/cms/media/MediaGalleryBrowserPage'));
const MediaUploadWorkspacePage = lazy(() => import('../pages/chairman/cms/media/MediaUploadWorkspacePage'));
const MediaDetailsAndEditorPage = lazy(() => import('../pages/chairman/cms/media/MediaDetailsAndEditorPage'));
const MediaAuditAndFailedPage = lazy(() => import('../pages/chairman/cms/media/MediaAuditAndFailedPage'));
const UpdatesOverviewAndAnalyticsPage = lazy(() => import('../pages/chairman/cms/updates/UpdatesOverviewAndAnalyticsPage'));
const UpdatesDirectoryPage = lazy(() => import('../pages/chairman/cms/updates/UpdatesDirectoryPage'));
const UpdateCreateEditPage = lazy(() => import('../pages/chairman/cms/updates/UpdateCreateEditPage'));
const TickerAndPlacementStudioPage = lazy(() => import('../pages/chairman/cms/updates/TickerAndPlacementStudioPage'));
const SeoOverviewAndAuditPage = lazy(() => import('../pages/chairman/cms/seo/SeoOverviewAndAuditPage'));
const SeoGlobalAndTechnicalPage = lazy(() => import('../pages/chairman/cms/seo/SeoGlobalAndTechnicalPage'));
const SeoPageAndContentEditorPage = lazy(() => import('../pages/chairman/cms/seo/SeoPageAndContentEditorPage'));
const SeoPreviewAndSocialStudioPage = lazy(() => import('../pages/chairman/cms/seo/SeoPreviewAndSocialStudioPage'));
const EnquiryOverviewAndReportsPage = lazy(() => import('../pages/chairman/cms/enquiries/EnquiryOverviewAndReportsPage'));
const EnquiryDirectoryPage = lazy(() => import('../pages/chairman/cms/enquiries/EnquiryDirectoryPage'));
const EnquiryDetailWorkspacePage = lazy(() => import('../pages/chairman/cms/enquiries/EnquiryDetailWorkspacePage'));
const EnquiryBuilderAndConfigPage = lazy(() => import('../pages/chairman/cms/enquiries/EnquiryBuilderAndConfigPage'));
const PublicPagesDirectoryPage = lazy(() => import('../pages/chairman/cms/pages/PublicPagesDirectoryPage'));
const PublicPageEditorWorkspace = lazy(() => import('../pages/chairman/cms/pages/PublicPageEditorWorkspace'));
const PublicPageMediaNavPreviewPage = lazy(() => import('../pages/chairman/cms/pages/PublicPageMediaNavPreviewPage'));
const AnalyticsOverviewAndRealtimePage = lazy(() => import('../pages/chairman/cms/analytics/AnalyticsOverviewAndRealtimePage'));
const AnalyticsPagesAndSectionsPage = lazy(() => import('../pages/chairman/cms/analytics/AnalyticsPagesAndSectionsPage'));
const AnalyticsContentAndConversionsPage = lazy(() => import('../pages/chairman/cms/analytics/AnalyticsContentAndConversionsPage'));
const AnalyticsAcquisitionTechPerformancePage = lazy(() => import('../pages/chairman/cms/analytics/AnalyticsAcquisitionTechPerformancePage'));
const AnalyticsCampaignsReportsPrivacyPage = lazy(() => import('../pages/chairman/cms/analytics/AnalyticsCampaignsReportsPrivacyPage'));
const NotFoundPage = lazy(() => import('./NotFoundPage'));

export const AppRouter = () => {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<FullPageLoader message="Initializing frontend route components..." />}>
        <Routes>
          {/* Public College Website Shell (Root '/' and official CMS-powered public pages) */}
          <Route element={<PublicLayout />}>
            <Route path={ROUTES.ROOT} element={<HomePage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/about" element={<CmsDynamicPage fixedSlug="about" />} />
            <Route path="/vision-mission" element={<CmsDynamicPage fixedSlug="about-vision-mission" />} />
            <Route path="/about/vision-mission" element={<CmsDynamicPage fixedSlug="about-vision-mission" />} />
            <Route path="/leadership" element={<CmsDynamicPage fixedSlug="about-leadership" />} />
            <Route path="/about/leadership" element={<CmsDynamicPage fixedSlug="about-leadership" />} />
            <Route path="/about/facilities" element={<CmsDynamicPage fixedSlug="about-facilities" />} />
            <Route path="/facilities" element={<CmsDynamicPage fixedSlug="about-facilities" />} />
            <Route path="/academics" element={<CmsDynamicPage fixedSlug="academics" />} />
            <Route path="/academics/branches" element={<PublicBranchesPage />} />
            <Route path="/academics/branches/:slug" element={<PublicBranchDetailPage />} />
            <Route path="/branches" element={<PublicBranchesPage />} />
            <Route path="/branches/:slug" element={<PublicBranchDetailPage />} />
            <Route path="/faculty" element={<PublicFacultyDirectoryPage />} />
            <Route path="/faculty-directory" element={<PublicFacultyDirectoryPage />} />
            <Route path="/faculty/:slug" element={<PublicFacultyDetailPage />} />
            <Route path="/campus-life" element={<CmsDynamicPage fixedSlug="student-life" />} />
            <Route path="/student-life" element={<CmsDynamicPage fixedSlug="student-life" />} />
            <Route path="/events" element={<PublicEventsNewsPage defaultTab="events" />} />
            <Route path="/events/:slug" element={<PublicEventsNewsPage defaultTab="events" />} />
            <Route path="/calendar" element={<PublicEventsNewsPage defaultTab="events" />} />
            <Route path="/news" element={<PublicEventsNewsPage defaultTab="news" />} />
            <Route path="/news/:slug" element={<PublicEventsNewsPage defaultTab="news" />} />
            <Route path="/circulars" element={<PublicCircularsPage />} />
            <Route path="/announcements" element={<PublicCircularsPage />} />
            <Route path="/gallery" element={<PublicGalleryPage />} />
            <Route path="/gallery/:slug" element={<PublicGalleryPage />} />
            <Route path="/downloads" element={<PublicDownloadsPage />} />
            <Route path="/faq" element={<PublicFaqPage />} />
            <Route path="/contact" element={<PublicContactPage />} />
            <Route path="/privacy-policy" element={<CmsDynamicPage fixedSlug="privacy-policy" />} />
            <Route path="/privacy" element={<CmsDynamicPage fixedSlug="privacy-policy" />} />
            <Route path="/terms-and-conditions" element={<CmsDynamicPage fixedSlug="terms-and-conditions" />} />
            <Route path="/terms" element={<CmsDynamicPage fixedSlug="terms-and-conditions" />} />
            <Route path="/anti-ragging" element={<CmsDynamicPage fixedSlug="anti-ragging" />} />
            <Route path="/code-of-conduct" element={<CmsDynamicPage fixedSlug="code-of-conduct" />} />
            <Route path="/pages/:slug" element={<CmsDynamicPage />} />
            <Route path={ROUTES.ADMISSIONS} element={<PublicAdmissionsPortalPage mode="portal" />} />
            <Route path="/admissions/apply" element={<PublicAdmissionsPortalPage mode="apply" />} />
            <Route path="/admissions/track" element={<PublicAdmissionsPortalPage mode="track" />} />
            <Route path="/admission" element={<PublicAdmissionsPortalPage mode="portal" />} />
            <Route path="/admission/apply" element={<PublicAdmissionsPortalPage mode="apply" />} />
            <Route path="/admission/track" element={<PublicAdmissionsPortalPage mode="track" />} />
            <Route path="/apply" element={<PublicAdmissionsPortalPage mode="apply" />} />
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

            {/* 2C. Complete Section Management System (20 Modules + 17-Tab Section Details) */}
            <Route path="/dashboard/chairman/sections" element={<SectionDashboardPage mode="dashboard" />} />
            <Route path="/dashboard/chairman/sections/all" element={<SectionDashboardPage mode="all" />} />
            <Route path="/dashboard/chairman/sections/create" element={<SectionWizardPage />} />
            <Route path="/dashboard/chairman/sections/details" element={<SectionDetailsPage />} />
            <Route path="/dashboard/chairman/sections/allocation" element={<SectionOpsWorkspacePage mode="allocation" />} />
            <Route path="/dashboard/chairman/sections/transfers" element={<SectionOpsWorkspacePage mode="transfers" />} />
            <Route path="/dashboard/chairman/sections/roll-numbers" element={<SectionOpsWorkspacePage mode="roll-numbers" />} />
            <Route path="/dashboard/chairman/sections/teachers" element={<SectionOpsWorkspacePage mode="teachers" />} />
            <Route path="/dashboard/chairman/sections/subjects" element={<SectionOpsWorkspacePage mode="subjects" />} />
            <Route path="/dashboard/chairman/sections/classrooms" element={<SectionOpsWorkspacePage mode="classrooms" />} />
            <Route path="/dashboard/chairman/sections/capacity" element={<SectionOpsWorkspacePage mode="capacity" />} />
            <Route path="/dashboard/chairman/sections/timetable" element={<SectionOpsWorkspacePage mode="timetable" />} />
            <Route path="/dashboard/chairman/sections/attendance" element={<SectionOpsWorkspacePage mode="attendance" />} />
            <Route path="/dashboard/chairman/sections/examinations" element={<SectionOpsWorkspacePage mode="examinations" />} />
            <Route path="/dashboard/chairman/sections/fees" element={<SectionOpsWorkspacePage mode="fees" />} />
            <Route path="/dashboard/chairman/sections/reports" element={<SectionOpsWorkspacePage mode="reports" />} />
            <Route path="/dashboard/chairman/sections/comparison" element={<SectionOpsWorkspacePage mode="comparison" />} />
            <Route path="/dashboard/chairman/sections/archived" element={<SectionDashboardPage mode="archived" />} />
            <Route path="/dashboard/chairman/sections/custom-fields" element={<SectionOpsWorkspacePage mode="custom-fields" />} />
            <Route path="/dashboard/chairman/sections/settings" element={<SectionOpsWorkspacePage mode="settings" />} />
            <Route path="/dashboard/chairman/sections/:sectionId" element={<SectionDetailsPage />} />

            {/* 3. Complete Admission Management System (26 Dedicated Modules + Review Workspace) */}
            <Route path="/dashboard/chairman/admissions" element={<AdmissionDashboardPage mode="dashboard" />} />
            <Route path="/dashboard/chairman/admissions/publish" element={<AdmissionPublishWizardPage />} />
            <Route path="/dashboard/chairman/admissions/campaigns" element={<AdmissionDashboardPage mode="campaigns" />} />
            <Route path="/dashboard/chairman/admissions/active" element={<AdmissionDashboardPage mode="active" />} />
            <Route path="/dashboard/chairman/admissions/archived" element={<AdmissionDashboardPage mode="archived" />} />
            <Route path="/dashboard/chairman/admissions/applications" element={<AdmissionApplicationsWorkspacePage mode="applications" />} />
            <Route path="/dashboard/chairman/admissions/new" element={<AdmissionApplicationsWorkspacePage mode="new" />} />
            <Route path="/dashboard/chairman/admissions/shortlisted" element={<AdmissionApplicationsWorkspacePage mode="shortlisted" />} />
            <Route path="/dashboard/chairman/admissions/approved" element={<AdmissionApplicationsWorkspacePage mode="approved" />} />
            <Route path="/dashboard/chairman/admissions/approvals" element={<AdmissionApplicationsWorkspacePage mode="approved" />} />
            <Route path="/dashboard/chairman/admissions/rejected" element={<AdmissionApplicationsWorkspacePage mode="rejected" />} />
            <Route path="/dashboard/chairman/admissions/waitlisted" element={<AdmissionApplicationsWorkspacePage mode="waitlisted" />} />
            <Route path="/dashboard/chairman/admissions/branch-wise" element={<AdmissionApplicationsWorkspacePage mode="branch-wise" />} />
            <Route path="/dashboard/chairman/admissions/section-wise" element={<AdmissionApplicationsWorkspacePage mode="section-wise" />} />
            <Route path="/dashboard/chairman/admissions/enrollment" element={<AdmissionApplicationsWorkspacePage mode="enrollment" />} />
            <Route path="/dashboard/chairman/admissions/parents" element={<AdmissionApplicationsWorkspacePage mode="parents" />} />
            <Route path="/dashboard/chairman/admissions/pending-verification" element={<AdmissionVerificationReviewPage mode="pending-verification" />} />
            <Route path="/dashboard/chairman/admissions/document-verification" element={<AdmissionVerificationReviewPage mode="verification" />} />
            <Route path="/dashboard/chairman/admissions/documents" element={<AdmissionVerificationReviewPage mode="verification" />} />
            <Route path="/dashboard/chairman/admissions/interviews" element={<AdmissionVerificationReviewPage mode="interviews" />} />
            <Route path="/dashboard/chairman/admissions/review/:applicationId" element={<AdmissionVerificationReviewPage mode="review" />} />
            <Route path="/dashboard/chairman/admissions/payments" element={<AdmissionOpsReportsPage mode="payments" />} />
            <Route path="/dashboard/chairman/admissions/fee-config" element={<AdmissionOpsReportsPage mode="fee-config" />} />
            <Route path="/dashboard/chairman/admissions/seats" element={<AdmissionOpsReportsPage mode="seats" />} />
            <Route path="/dashboard/chairman/admissions/number-generation" element={<AdmissionOpsReportsPage mode="number-generation" />} />
            <Route path="/dashboard/chairman/admissions/notifications" element={<AdmissionOpsReportsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/admissions/reports" element={<AdmissionOpsReportsPage mode="reports" />} />
            <Route path="/dashboard/chairman/admissions/settings" element={<AdmissionOpsReportsPage mode="settings" />} />

            {/* 4. Complete Student Management System (15 Dedicated Modules + 9-Tab Student Profile) */}
            <Route path="/dashboard/chairman/students/overview" element={<StudentDashboardDirectoryPage mode="overview" />} />
            <Route path="/dashboard/chairman/students" element={<StudentDashboardDirectoryPage mode="directory" />} />
            <Route path="/dashboard/chairman/students/add" element={<StudentRegistrationWizardPage />} />
            <Route path="/dashboard/chairman/students/profile" element={<StudentProfilePage />} />
            <Route path="/dashboard/chairman/students/enrollments" element={<StudentAcademicOpsPage mode="enrollments" />} />
            <Route path="/dashboard/chairman/students/promotions" element={<StudentAcademicOpsPage mode="promotions" />} />
            <Route path="/dashboard/chairman/students/transfers" element={<StudentAcademicOpsPage mode="transfers" />} />
            <Route path="/dashboard/chairman/students/status" element={<StudentAcademicOpsPage mode="status" />} />
            <Route path="/dashboard/chairman/students/documents" element={<StudentServicesGovernancePage mode="documents" />} />
            <Route path="/dashboard/chairman/students/id-cards" element={<StudentServicesGovernancePage mode="id-cards" />} />
            <Route path="/dashboard/chairman/students/accounts" element={<StudentServicesGovernancePage mode="accounts" />} />
            <Route path="/dashboard/chairman/students/import-export" element={<StudentServicesGovernancePage mode="import-export" />} />
            <Route path="/dashboard/chairman/students/reports" element={<StudentServicesGovernancePage mode="reports" />} />
            <Route path="/dashboard/chairman/students/custom-fields" element={<StudentServicesGovernancePage mode="custom-fields" />} />
            <Route path="/dashboard/chairman/students/activity" element={<StudentServicesGovernancePage mode="activity" />} />
            <Route path="/dashboard/chairman/students/:studentId" element={<StudentProfilePage />} />

            {/* 5. Complete Faculty & Lecturer Management System (20 Dedicated Modules + 14-Tab Profile) */}
            <Route path="/dashboard/chairman/faculty/overview" element={<FacultyDashboardDirectoryPage mode="overview" />} />
            <Route path="/dashboard/chairman/faculty" element={<FacultyDashboardDirectoryPage mode="directory" />} />
            <Route path="/dashboard/chairman/faculty/add" element={<FacultyRegistrationWizardPage />} />
            <Route path="/dashboard/chairman/faculty/profile" element={<FacultyProfilePage />} />
            <Route path="/dashboard/chairman/faculty/departments" element={<FacultyAssignmentsWorkloadPage mode="departments" />} />
            <Route path="/dashboard/chairman/faculty/branches" element={<FacultyAssignmentsWorkloadPage mode="branches" />} />
            <Route path="/dashboard/chairman/faculty/subjects" element={<FacultyAssignmentsWorkloadPage mode="subjects" />} />
            <Route path="/dashboard/chairman/faculty/assignments" element={<FacultyAssignmentsWorkloadPage mode="subjects" />} />
            <Route path="/dashboard/chairman/faculty/sections" element={<FacultyAssignmentsWorkloadPage mode="sections" />} />
            <Route path="/dashboard/chairman/faculty/class-teachers" element={<FacultyAssignmentsWorkloadPage mode="class-teachers" />} />
            <Route path="/dashboard/chairman/faculty/workload" element={<FacultyAssignmentsWorkloadPage mode="workload" />} />
            <Route path="/dashboard/chairman/faculty/timetable" element={<FacultyAssignmentsWorkloadPage mode="timetable" />} />
            <Route path="/dashboard/chairman/faculty/attendance" element={<FacultyOpsGovPage mode="attendance" />} />
            <Route path="/dashboard/chairman/faculty/documents" element={<FacultyOpsGovPage mode="documents" />} />
            <Route path="/dashboard/chairman/faculty/accounts" element={<FacultyOpsGovPage mode="accounts" />} />
            <Route path="/dashboard/chairman/faculty/leaves" element={<FacultyOpsGovPage mode="leaves" />} />
            <Route path="/dashboard/chairman/faculty/performance" element={<FacultyOpsGovPage mode="performance" />} />
            <Route path="/dashboard/chairman/faculty/salary" element={<FacultyOpsGovPage mode="salary" />} />
            <Route path="/dashboard/chairman/faculty/reports" element={<FacultyOpsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/faculty/custom-fields" element={<FacultyOpsGovPage mode="custom-fields" />} />
            <Route path="/dashboard/chairman/faculty/activity" element={<FacultyOpsGovPage mode="activity" />} />
            <Route path="/dashboard/chairman/faculty/:facultyId" element={<FacultyProfilePage />} />

            {/* 6. Academic Operations */}
            <Route path="/dashboard/chairman/academics/subjects" element={<ChairmanAcademicOpsPage mode="subjects" />} />
            <Route path="/dashboard/chairman/academics/timetables" element={<TimetableDashboardGridPage mode="overview" />} />
            <Route path="/dashboard/chairman/academics/classrooms" element={<ChairmanAcademicOpsPage mode="classrooms" />} />
            <Route path="/dashboard/chairman/academics/documents" element={<ChairmanAcademicOpsPage mode="documents" />} />
            <Route path="/dashboard/chairman/documents" element={<ChairmanAcademicOpsPage mode="documents" />} />

            {/* 6B. Complete Enterprise Timetable Management System (44 Dedicated Modules — Sections A-F) */}
            <Route path="/dashboard/chairman/timetables" element={<TimetableDashboardGridPage mode="overview" />} />
            <Route path="/dashboard/chairman/timetables/overview" element={<TimetableDashboardGridPage mode="overview" />} />
            <Route path="/dashboard/chairman/timetables/master" element={<TimetableDashboardGridPage mode="master" />} />
            <Route path="/dashboard/chairman/timetables/academic" element={<TimetableBuilderSchedulerPage mode="academic" />} />
            <Route path="/dashboard/chairman/timetables/branch-wise" element={<TimetableDashboardGridPage mode="branch-wise" />} />
            <Route path="/dashboard/chairman/timetables/year-wise" element={<TimetableDashboardGridPage mode="year-wise" />} />
            <Route path="/dashboard/chairman/timetables/section-wise" element={<TimetableDashboardGridPage mode="section-wise" />} />
            <Route path="/dashboard/chairman/timetables/class-wise" element={<TimetableDashboardGridPage mode="class-wise" />} />
            <Route path="/dashboard/chairman/timetables/faculty-wise" element={<TimetableDashboardGridPage mode="faculty-wise" />} />
            <Route path="/dashboard/chairman/timetables/subject-wise" element={<TimetableDashboardGridPage mode="subject-wise" />} />
            <Route path="/dashboard/chairman/timetables/classroom-wise" element={<TimetableDashboardGridPage mode="classroom-wise" />} />
            <Route path="/dashboard/chairman/timetables/lab-wise" element={<TimetableDashboardGridPage mode="lab-wise" />} />

            <Route path="/dashboard/chairman/timetables/working-timings" element={<TimetableInfraSetupPage mode="working-timings" />} />
            <Route path="/dashboard/chairman/timetables/periods" element={<TimetableInfraSetupPage mode="periods" />} />
            <Route path="/dashboard/chairman/timetables/breaks" element={<TimetableInfraSetupPage mode="breaks" />} />
            <Route path="/dashboard/chairman/timetables/saturday-special" element={<TimetableInfraSetupPage mode="saturday-special" />} />
            <Route path="/dashboard/chairman/timetables/holidays" element={<TimetableInfraSetupPage mode="holidays" />} />
            <Route path="/dashboard/chairman/timetables/rules" element={<TimetableOpsGovPage mode="rules" />} />

            <Route path="/dashboard/chairman/timetables/create" element={<TimetableBuilderSchedulerPage mode="create" />} />
            <Route path="/dashboard/chairman/timetables/manual-builder" element={<TimetableBuilderSchedulerPage mode="manual-builder" />} />
            <Route path="/dashboard/chairman/timetables/auto-generator" element={<TimetableBuilderSchedulerPage mode="auto-generator" />} />
            <Route path="/dashboard/chairman/timetables/lab-scheduler" element={<TimetableBuilderSchedulerPage mode="lab-scheduler" />} />
            <Route path="/dashboard/chairman/timetables/copy-clone" element={<TimetableBuilderSchedulerPage mode="copy-clone" />} />
            <Route path="/dashboard/chairman/timetables/templates" element={<TimetableOpsGovPage mode="templates" />} />
            <Route path="/dashboard/chairman/timetables/drafts" element={<TimetableOpsGovPage mode="drafts" />} />

            <Route path="/dashboard/chairman/timetables/classrooms" element={<TimetableInfraSetupPage mode="classrooms" />} />
            <Route path="/dashboard/chairman/timetables/labs" element={<TimetableResourcesAvailPage mode="labs" />} />
            <Route path="/dashboard/chairman/timetables/room-allocation" element={<TimetableInfraSetupPage mode="room-allocation" />} />
            <Route path="/dashboard/chairman/timetables/room-availability" element={<TimetableResourcesAvailPage mode="room-availability" />} />
            <Route path="/dashboard/chairman/timetables/faculty-availability" element={<TimetableResourcesAvailPage mode="faculty-availability" />} />
            <Route path="/dashboard/chairman/timetables/faculty-workload" element={<TimetableResourcesAvailPage mode="faculty-workload" />} />
            <Route path="/dashboard/chairman/timetables/free-finder" element={<TimetableResourcesAvailPage mode="free-finder" />} />

            <Route path="/dashboard/chairman/timetables/substitutions" element={<TimetableOpsGovPage mode="substitutions" />} />
            <Route path="/dashboard/chairman/timetables/leave-impact" element={<TimetableOpsGovPage mode="leave-impact" />} />
            <Route path="/dashboard/chairman/timetables/conflicts" element={<TimetableOpsGovPage mode="conflicts" />} />
            <Route path="/dashboard/chairman/timetables/change-requests" element={<TimetableChangeApprovalPage mode="change-requests" />} />
            <Route path="/dashboard/chairman/timetables/approvals" element={<TimetableChangeApprovalPage mode="approvals" />} />
            <Route path="/dashboard/chairman/timetables/publishing" element={<TimetableOpsGovPage mode="publishing" />} />
            <Route path="/dashboard/chairman/timetables/history" element={<TimetableOpsGovPage mode="history" />} />
            <Route path="/dashboard/chairman/timetables/audit-logs" element={<TimetableOpsGovPage mode="audit-logs" />} />

            <Route path="/dashboard/chairman/timetables/student-parent-views" element={<TimetableChangeApprovalPage mode="student-parent-views" />} />
            <Route path="/dashboard/chairman/timetables/faculty-summary" element={<TimetableChangeApprovalPage mode="faculty-summary" />} />
            <Route path="/dashboard/chairman/timetables/export-center" element={<TimetableChangeApprovalPage mode="export-center" />} />
            <Route path="/dashboard/chairman/timetables/reports" element={<TimetableOpsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/timetables/settings" element={<TimetableOpsGovPage mode="settings" />} />

            {/* 7. Complete Enterprise Student & Faculty Attendance Management System (26+ Dedicated Modules) */}
            <Route path="/dashboard/chairman/attendance" element={<AttendanceDashboardStudentsPage mode="overview" />} />
            <Route path="/dashboard/chairman/attendance/overview" element={<AttendanceDashboardStudentsPage mode="overview" />} />
            <Route path="/dashboard/chairman/attendance/today" element={<AttendanceDashboardStudentsPage mode="today" />} />
            <Route path="/dashboard/chairman/attendance/semester-wise" element={<AttendanceDashboardStudentsPage mode="semester-wise" />} />
            <Route path="/dashboard/chairman/attendance/analytics" element={<AttendanceDashboardStudentsPage mode="analytics" />} />
            <Route path="/dashboard/chairman/attendance/daily" element={<AttendanceMarkingWorkspacesPage mode="daily" />} />
            <Route path="/dashboard/chairman/attendance/period-wise" element={<AttendanceMarkingWorkspacesPage mode="period-wise" />} />
            <Route path="/dashboard/chairman/attendance/subject-wise" element={<AttendanceDashboardStudentsPage mode="subject-wise" />} />
            <Route path="/dashboard/chairman/attendance/branch-wise" element={<AttendanceDashboardStudentsPage mode="branch-wise" />} />
            <Route path="/dashboard/chairman/attendance/section-wise" element={<AttendanceDashboardStudentsPage mode="section-wise" />} />
            <Route path="/dashboard/chairman/attendance/students" element={<AttendanceDashboardStudentsPage mode="students" />} />
            <Route path="/dashboard/chairman/attendance/corrections" element={<AttendanceGovernanceOpsPage mode="corrections" />} />
            <Route path="/dashboard/chairman/attendance/approvals" element={<AttendanceGovernanceOpsPage mode="approvals" />} />
            <Route path="/dashboard/chairman/attendance/student-leaves" element={<AttendanceFacultyLeavePage mode="student-leaves" />} />
            <Route path="/dashboard/chairman/attendance/late-arrivals" element={<AttendanceFacultyLeavePage mode="late-arrivals" />} />
            <Route path="/dashboard/chairman/attendance/early-departures" element={<AttendanceFacultyLeavePage mode="early-departures" />} />
            <Route path="/dashboard/chairman/attendance/faculty" element={<AttendanceFacultyLeavePage mode="faculty" />} />
            <Route path="/dashboard/chairman/attendance/faculty-records" element={<AttendanceFacultyLeavePage mode="faculty-records" />} />
            <Route path="/dashboard/chairman/attendance/faculty-leaves" element={<AttendanceFacultyLeavePage mode="faculty-leaves" />} />
            <Route path="/dashboard/chairman/attendance/faculty-late-arrivals" element={<AttendanceFacultyLeavePage mode="faculty-late-arrivals" />} />
            <Route path="/dashboard/chairman/attendance/faculty-corrections" element={<AttendanceFacultyLeavePage mode="faculty-corrections" />} />
            <Route path="/dashboard/chairman/attendance/percentage-analysis" element={<AttendanceDashboardStudentsPage mode="percentage-analysis" />} />
            <Route path="/dashboard/chairman/attendance/low-attendance" element={<AttendanceDashboardStudentsPage mode="low-attendance" />} />
            <Route path="/dashboard/chairman/attendance/shortage-alerts" element={<AttendanceDashboardStudentsPage mode="shortage-alerts" />} />
            <Route path="/dashboard/chairman/attendance/notifications" element={<AttendanceGovernanceOpsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/attendance/biometric" element={<AttendanceBiometricDevicesPage mode="biometric" />} />
            <Route path="/dashboard/chairman/attendance/devices" element={<AttendanceBiometricDevicesPage mode="devices" />} />
            <Route path="/dashboard/chairman/attendance/reports" element={<AttendanceGovernanceOpsPage mode="reports" />} />
            <Route path="/dashboard/chairman/attendance/settings" element={<AttendanceGovernanceOpsPage mode="settings" />} />
            <Route path="/dashboard/chairman/attendance/activity" element={<AttendanceGovernanceOpsPage mode="activity" />} />
            {/* Legacy Attendance Aliases Preserved */}
            <Route path="/dashboard/chairman/attendance/class-wise" element={<AttendanceDashboardStudentsPage mode="class-wise" />} />
            <Route path="/dashboard/chairman/attendance/calendar" element={<AttendanceGovernanceOpsPage mode="calendar" />} />
            <Route path="/dashboard/chairman/attendance/mark" element={<AttendanceMarkingWorkspacesPage mode="mark" />} />
            <Route path="/dashboard/chairman/attendance/bulk" element={<AttendanceMarkingWorkspacesPage mode="bulk" />} />
            <Route path="/dashboard/chairman/attendance/shortage" element={<AttendanceDashboardStudentsPage mode="shortage" />} />

            {/* 7B. Complete Enterprise Leave, Permission, On-Duty & Holiday System (29 Dedicated Modules) */}
            <Route path="/dashboard/chairman/leaves" element={<LeaveOverviewPoliciesPage mode="overview" />} />
            <Route path="/dashboard/chairman/leaves/overview" element={<LeaveOverviewPoliciesPage mode="overview" />} />
            <Route path="/dashboard/chairman/leaves/students" element={<LeaveRequestsApprovalsPage mode="student-leaves" />} />
            <Route path="/dashboard/chairman/leaves/parents" element={<LeaveRequestsApprovalsPage mode="parent-leaves" />} />
            <Route path="/dashboard/chairman/leaves/faculty" element={<LeaveRequestsApprovalsPage mode="faculty-leaves" />} />
            <Route path="/dashboard/chairman/leaves/staff" element={<LeaveRequestsApprovalsPage mode="staff-leaves" />} />
            <Route path="/dashboard/chairman/leaves/approvals" element={<LeaveRequestsApprovalsPage mode="approvals" />} />
            <Route path="/dashboard/chairman/leaves/approved" element={<LeaveRequestsApprovalsPage mode="approved" />} />
            <Route path="/dashboard/chairman/leaves/rejected" element={<LeaveRequestsApprovalsPage mode="rejected" />} />
            <Route path="/dashboard/chairman/leaves/pending" element={<LeaveRequestsApprovalsPage mode="pending" />} />
            <Route path="/dashboard/chairman/leaves/student-permissions" element={<LeavePermOdCancelPage mode="permissions-students" />} />
            <Route path="/dashboard/chairman/leaves/faculty-permissions" element={<LeavePermOdCancelPage mode="permissions-faculty" />} />
            <Route path="/dashboard/chairman/leaves/od" element={<LeavePermOdCancelPage mode="od-all" />} />
            <Route path="/dashboard/chairman/leaves/student-od" element={<LeavePermOdCancelPage mode="od-students" />} />
            <Route path="/dashboard/chairman/leaves/faculty-od" element={<LeavePermOdCancelPage mode="od-faculty" />} />
            <Route path="/dashboard/chairman/leaves/types" element={<LeaveOverviewPoliciesPage mode="types" />} />
            <Route path="/dashboard/chairman/leaves/policies" element={<LeaveOverviewPoliciesPage mode="policies" />} />
            <Route path="/dashboard/chairman/leaves/balances" element={<LeaveOverviewPoliciesPage mode="balances" />} />
            <Route path="/dashboard/chairman/leaves/calendar" element={<LeaveHolidayReportsGovPage mode="calendar" />} />
            <Route path="/dashboard/chairman/leaves/holidays" element={<LeaveHolidayReportsGovPage mode="holidays" />} />
            <Route path="/dashboard/chairman/leaves/department-wise" element={<LeaveRequestsApprovalsPage mode="department-wise" />} />
            <Route path="/dashboard/chairman/leaves/branch-wise" element={<LeaveRequestsApprovalsPage mode="branch-wise" />} />
            <Route path="/dashboard/chairman/leaves/cancellations" element={<LeavePermOdCancelPage mode="cancellations" />} />
            <Route path="/dashboard/chairman/leaves/extensions" element={<LeavePermOdCancelPage mode="extensions" />} />
            <Route path="/dashboard/chairman/leaves/emergency" element={<LeaveRequestsApprovalsPage mode="emergency" />} />
            <Route path="/dashboard/chairman/leaves/substitutions" element={<LeavePermOdCancelPage mode="substitutions" />} />
            <Route path="/dashboard/chairman/leaves/reports" element={<LeaveHolidayReportsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/leaves/notifications" element={<LeaveHolidayReportsGovPage mode="notifications" />} />
            <Route path="/dashboard/chairman/leaves/settings" element={<LeaveHolidayReportsGovPage mode="settings" />} />
            <Route path="/dashboard/chairman/leaves/activity" element={<LeaveHolidayReportsGovPage mode="activity" />} />

            {/* 7B. Complete Enterprise Digital Classroom, Homework & Study Materials System (28 Dedicated Modules) */}
            <Route path="/dashboard/chairman/classroom" element={<ClassroomDashboardClassesPage mode="overview" />} />
            <Route path="/dashboard/chairman/classroom/overview" element={<ClassroomDashboardClassesPage mode="overview" />} />
            <Route path="/dashboard/chairman/classroom/my-classes" element={<ClassroomDashboardClassesPage mode="my-classes" />} />
            <Route path="/dashboard/chairman/classroom/homework" element={<ClassroomWorkAssignmentsPage mode="homework" />} />
            <Route path="/dashboard/chairman/classroom/create-homework" element={<ClassroomWorkAssignmentsPage mode="create-homework" />} />
            <Route path="/dashboard/chairman/classroom/all-homework" element={<ClassroomWorkAssignmentsPage mode="all-homework" />} />
            <Route path="/dashboard/chairman/classroom/assignments" element={<ClassroomWorkAssignmentsPage mode="assignments" />} />
            <Route path="/dashboard/chairman/classroom/create-assignment" element={<ClassroomWorkAssignmentsPage mode="create-assignment" />} />
            <Route path="/dashboard/chairman/classroom/submissions" element={<ClassroomSubmissionsEvalPage mode="submissions" />} />
            <Route path="/dashboard/chairman/classroom/pending-submissions" element={<ClassroomSubmissionsEvalPage mode="pending" />} />
            <Route path="/dashboard/chairman/classroom/late-submissions" element={<ClassroomSubmissionsEvalPage mode="late" />} />
            <Route path="/dashboard/chairman/classroom/evaluated" element={<ClassroomSubmissionsEvalPage mode="evaluated" />} />
            <Route path="/dashboard/chairman/classroom/feedback" element={<ClassroomSubmissionsEvalPage mode="feedback" />} />
            <Route path="/dashboard/chairman/classroom/materials" element={<ClassroomMaterialsMediaPage mode="materials" />} />
            <Route path="/dashboard/chairman/classroom/upload-materials" element={<ClassroomMaterialsMediaPage mode="upload-materials" />} />
            <Route path="/dashboard/chairman/classroom/subject-notes" element={<ClassroomMaterialsMediaPage mode="subject-notes" />} />
            <Route path="/dashboard/chairman/classroom/units" element={<ClassroomMaterialsMediaPage mode="subject-notes" />} />
            <Route path="/dashboard/chairman/classroom/videos" element={<ClassroomMaterialsMediaPage mode="videos" />} />
            <Route path="/dashboard/chairman/classroom/question-papers" element={<ClassroomMaterialsMediaPage mode="question-papers" />} />
            <Route path="/dashboard/chairman/classroom/important-questions" element={<ClassroomMaterialsMediaPage mode="important-questions" />} />
            <Route path="/dashboard/chairman/classroom/practicals" element={<ClassroomPracticalProjectsPage mode="practicals" />} />
            <Route path="/dashboard/chairman/classroom/projects" element={<ClassroomPracticalProjectsPage mode="projects" />} />
            <Route path="/dashboard/chairman/classroom/announcements" element={<ClassroomCommDoubtsGovPage mode="announcements" />} />
            <Route path="/dashboard/chairman/classroom/doubts" element={<ClassroomCommDoubtsGovPage mode="doubts" />} />
            <Route path="/dashboard/chairman/classroom/performance" element={<ClassroomDashboardClassesPage mode="performance" />} />
            <Route path="/dashboard/chairman/classroom/categories" element={<ClassroomCommDoubtsGovPage mode="categories" />} />
            <Route path="/dashboard/chairman/classroom/reports" element={<ClassroomCommDoubtsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/classroom/settings" element={<ClassroomCommDoubtsGovPage mode="settings" />} />
            <Route path="/dashboard/chairman/classroom/activity" element={<ClassroomCommDoubtsGovPage mode="activity" />} />

            {/* 8. Complete Enterprise Examination & Marks Management System (35 Dedicated Modules) */}
            <Route path="/dashboard/chairman/exams" element={<ExamDashboardPlanningPage mode="overview" />} />
            <Route path="/dashboard/chairman/exams/overview" element={<ExamDashboardPlanningPage mode="overview" />} />
            <Route path="/dashboard/chairman/exams/calendar" element={<ExamDashboardPlanningPage mode="calendar" />} />
            <Route path="/dashboard/chairman/exams/categories" element={<ExamDashboardPlanningPage mode="categories" />} />
            <Route path="/dashboard/chairman/exams/create" element={<ExamDashboardPlanningPage mode="create" />} />
            <Route path="/dashboard/chairman/exams/schedule" element={<ExamDashboardPlanningPage mode="schedule" />} />
            <Route path="/dashboard/chairman/exams/timetable" element={<ExamDashboardPlanningPage mode="exam-timetable" />} />
            <Route path="/dashboard/chairman/exams/subject-wise" element={<ExamDashboardPlanningPage mode="subject-wise" />} />
            <Route path="/dashboard/chairman/exams/class-wise" element={<ExamDashboardPlanningPage mode="class-wise" />} />
            <Route path="/dashboard/chairman/exams/branch-wise" element={<ExamDashboardPlanningPage mode="branch-wise" />} />
            <Route path="/dashboard/chairman/exams/registrations" element={<ExamRegistrationHallOpsPage mode="registrations" />} />
            <Route path="/dashboard/chairman/exams/hall-tickets" element={<ExamRegistrationHallOpsPage mode="hall-tickets" />} />
            <Route path="/dashboard/chairman/exams/attendance" element={<ExamRegistrationHallOpsPage mode="attendance" />} />
            <Route path="/dashboard/chairman/exams/marks-entry" element={<ExamMarksEntryWorkflowPage mode="marks-entry" />} />
            <Route path="/dashboard/chairman/exams/internal" element={<ExamMarksEntryWorkflowPage mode="internal" />} />
            <Route path="/dashboard/chairman/exams/assignment-project" element={<ExamMarksEntryWorkflowPage mode="assignment-project" />} />
            <Route path="/dashboard/chairman/exams/bulk-upload" element={<ExamMarksEntryWorkflowPage mode="bulk-upload" />} />
            <Route path="/dashboard/chairman/exams/external" element={<ExamMarksEntryWorkflowPage mode="external" />} />
            <Route path="/dashboard/chairman/exams/practical" element={<ExamMarksEntryWorkflowPage mode="practical" />} />
            <Route path="/dashboard/chairman/exams/verification" element={<ExamMarksEntryWorkflowPage mode="verification" />} />
            <Route path="/dashboard/chairman/exams/approval" element={<ExamMarksEntryWorkflowPage mode="approval" />} />
            <Route path="/dashboard/chairman/exams/moderation" element={<ExamMarksEntryWorkflowPage mode="moderation" />} />
            <Route path="/dashboard/chairman/exams/grading" element={<ExamResultsAnalyticsGovPage mode="grading" />} />
            <Route path="/dashboard/chairman/exams/calculation" element={<ExamResultsAnalyticsGovPage mode="calculation" />} />
            <Route path="/dashboard/chairman/exams/publication" element={<ExamResultsAnalyticsGovPage mode="publication" />} />
            <Route path="/dashboard/chairman/exams/student-results" element={<ExamResultsAnalyticsGovPage mode="student-results" />} />
            <Route path="/dashboard/chairman/exams/report-cards" element={<ExamResultsAnalyticsGovPage mode="report-cards" />} />
            <Route path="/dashboard/chairman/exams/rankings" element={<ExamResultsAnalyticsGovPage mode="rankings" />} />
            <Route path="/dashboard/chairman/exams/revaluation" element={<ExamResultsAnalyticsGovPage mode="revaluation" />} />
            <Route path="/dashboard/chairman/exams/backlogs" element={<ExamResultsAnalyticsGovPage mode="backlogs" />} />
            <Route path="/dashboard/chairman/exams/supplementary" element={<ExamResultsAnalyticsGovPage mode="supplementary" />} />
            <Route path="/dashboard/chairman/exams/analytics" element={<ExamResultsAnalyticsGovPage mode="analytics" />} />
            <Route path="/dashboard/chairman/exams/notifications" element={<ExamResultsAnalyticsGovPage mode="notifications" />} />
            <Route path="/dashboard/chairman/exams/reports" element={<ExamResultsAnalyticsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/exams/settings" element={<ExamResultsAnalyticsGovPage mode="settings" />} />
            <Route path="/dashboard/chairman/exams/history" element={<ExamResultsAnalyticsGovPage mode="history" />} />
            {/* Legacy Chairman Examination route aliases */}
            <Route path="/dashboard/chairman/examinations" element={<ExamDashboardPlanningPage mode="overview" />} />
            <Route path="/dashboard/chairman/examinations/create" element={<ExamDashboardPlanningPage mode="create" />} />
            <Route path="/dashboard/chairman/examinations/results" element={<ExamResultsAnalyticsGovPage mode="student-results" />} />

            {/* 9. Complete Enterprise Fee Management & Student Payment System (29 Dedicated Modules) */}
            <Route path="/dashboard/chairman/fees" element={<FeeOverviewStructuresPage mode="overview" />} />
            <Route path="/dashboard/chairman/fees/overview" element={<FeeOverviewStructuresPage mode="overview" />} />
            <Route path="/dashboard/chairman/fees/structures" element={<FeeOverviewStructuresPage mode="structures" />} />
            <Route path="/dashboard/chairman/fees/categories" element={<FeeOverviewStructuresPage mode="categories" />} />
            <Route path="/dashboard/chairman/fees/branch-structures" element={<FeeOverviewStructuresPage mode="branch-structures" />} />
            <Route path="/dashboard/chairman/fees/ay-structures" element={<FeeOverviewStructuresPage mode="ay-structures" />} />
            <Route path="/dashboard/chairman/fees/agreements" element={<FeeAgreementsInstallmentsPage mode="agreements" />} />
            <Route path="/dashboard/chairman/fees/assign" element={<FeeAgreementsInstallmentsPage mode="individual-assign" />} />
            <Route path="/dashboard/chairman/fees/admission-fees" element={<FeeAgreementsInstallmentsPage mode="admission-fees" />} />
            <Route path="/dashboard/chairman/fees/installments" element={<FeeAgreementsInstallmentsPage mode="installments" />} />
            <Route path="/dashboard/chairman/fees/student-ledger" element={<FeeAgreementsInstallmentsPage mode="student-ledger" />} />
            <Route path="/dashboard/chairman/fees/online-payments" element={<FeePaymentsCashTreasuryPage mode="online-payments" />} />
            <Route path="/dashboard/chairman/fees/cash-collection" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/dashboard/chairman/fees/cash-register" element={<FeePaymentsCashTreasuryPage mode="cash-register" />} />
            <Route path="/dashboard/chairman/fees/verification" element={<FeePaymentsCashTreasuryPage mode="verification" />} />
            <Route path="/dashboard/chairman/fees/receipts" element={<FeePaymentsCashTreasuryPage mode="receipts" />} />
            <Route path="/dashboard/chairman/fees/pending" element={<FeePaymentsCashTreasuryPage mode="pending" />} />
            <Route path="/dashboard/chairman/fees/outstanding" element={<FeePaymentsCashTreasuryPage mode="outstanding" />} />
            <Route path="/dashboard/chairman/fees/discounts" element={<FeeAdjustmentsGovReportsPage mode="discounts" />} />
            <Route path="/dashboard/chairman/fees/concessions" element={<FeeAdjustmentsGovReportsPage mode="concessions" />} />
            <Route path="/dashboard/chairman/fees/refunds" element={<FeeAdjustmentsGovReportsPage mode="refunds" />} />
            <Route path="/dashboard/chairman/fees/late-fees" element={<FeeAdjustmentsGovReportsPage mode="late-fees" />} />
            <Route path="/dashboard/chairman/fees/reminders" element={<FeeAdjustmentsGovReportsPage mode="reminders" />} />
            <Route path="/dashboard/chairman/fees/parent-portal" element={<PortalFeePaymentViewer roleMode="admin_preview" />} />
            <Route path="/dashboard/chairman/fees/reports" element={<FeeAdjustmentsGovReportsPage mode="reports" />} />
            <Route path="/dashboard/chairman/fees/daily-reports" element={<FeeAdjustmentsGovReportsPage mode="daily-reports" />} />
            <Route path="/dashboard/chairman/fees/accountant-reports" element={<FeeAdjustmentsGovReportsPage mode="accountant-reports" />} />
            <Route path="/dashboard/chairman/fees/reconciliation" element={<FeeAdjustmentsGovReportsPage mode="reconciliation" />} />
            <Route path="/dashboard/chairman/fees/settings" element={<FeeAdjustmentsGovReportsPage mode="settings" />} />
            <Route path="/dashboard/chairman/fees/history" element={<FeeAdjustmentsGovReportsPage mode="history" />} />
            {/* Legacy Chairman Fee aliases preserved cleanly */}
            <Route path="/dashboard/chairman/fees/dashboard" element={<FeeOverviewStructuresPage mode="overview" />} />
            <Route path="/dashboard/chairman/fees/transactions" element={<FeePaymentsCashTreasuryPage mode="receipts" />} />
            <Route path="/dashboard/chairman/fees/utr" element={<FeePaymentsCashTreasuryPage mode="verification" />} />
            <Route path="/dashboard/chairman/fees/dues" element={<FeePaymentsCashTreasuryPage mode="outstanding" />} />
            <Route path="/dashboard/chairman/receipts" element={<FeePaymentsCashTreasuryPage mode="receipts" />} />

            {/* 10. Accountant Management */}
            <Route path="/dashboard/chairman/accountants" element={<ChairmanAccountantCentre mode="list" />} />
            <Route path="/dashboard/chairman/accountants/permissions" element={<ChairmanAccountantCentre mode="permissions" />} />
            <Route path="/dashboard/chairman/accountants/activity" element={<ChairmanAccountantCentre mode="activity" />} />

            {/* 10B. Complete Enterprise Expense Management & College Accounting (27 Dedicated Modules) */}
            <Route path="/dashboard/chairman/expenses" element={<ExpenseDashboardCategoriesPage mode="overview" />} />
            <Route path="/dashboard/chairman/expenses/overview" element={<ExpenseDashboardCategoriesPage mode="overview" />} />
            <Route path="/dashboard/chairman/expenses/categories" element={<ExpenseDashboardCategoriesPage mode="categories" />} />
            <Route path="/dashboard/chairman/expenses/create" element={<ExpenseRequestsApprovalsPage mode="create" />} />
            <Route path="/dashboard/chairman/expenses/requests" element={<ExpenseRequestsApprovalsPage mode="requests" />} />
            <Route path="/dashboard/chairman/expenses/approvals" element={<ExpenseRequestsApprovalsPage mode="approvals" />} />
            <Route path="/dashboard/chairman/expenses/approved" element={<ExpenseRequestsApprovalsPage mode="approved" />} />
            <Route path="/dashboard/chairman/expenses/rejected" element={<ExpenseRequestsApprovalsPage mode="rejected" />} />
            <Route path="/dashboard/chairman/expenses/emergency" element={<ExpenseRequestsApprovalsPage mode="emergency" />} />
            <Route path="/dashboard/chairman/expenses/daily" element={<ExpenseRequestsApprovalsPage mode="daily" />} />
            <Route path="/dashboard/chairman/expenses/recurring" element={<ExpenseRequestsApprovalsPage mode="recurring" />} />
            <Route path="/dashboard/chairman/expenses/vendors" element={<ExpenseVendorsProcurementPage mode="vendors" />} />
            <Route path="/dashboard/chairman/expenses/procurement" element={<ExpenseVendorsProcurementPage mode="procurement" />} />
            <Route path="/dashboard/chairman/expenses/invoices" element={<ExpenseVendorsProcurementPage mode="invoices" />} />
            <Route path="/dashboard/chairman/expenses/cash-expenses" element={<ExpenseVendorsProcurementPage mode="cash-expenses" />} />
            <Route path="/dashboard/chairman/expenses/bank-expenses" element={<ExpenseVendorsProcurementPage mode="bank-expenses" />} />
            <Route path="/dashboard/chairman/expenses/processing" element={<ExpenseVendorsProcurementPage mode="processing" />} />
            <Route path="/dashboard/chairman/expenses/reimbursements" element={<ExpenseRequestsApprovalsPage mode="reimbursements" />} />
            <Route path="/dashboard/chairman/expenses/departments" element={<ExpenseRequestsApprovalsPage mode="departments" />} />
            <Route path="/dashboard/chairman/expenses/branches" element={<ExpenseRequestsApprovalsPage mode="branches" />} />
            <Route path="/dashboard/chairman/expenses/budgets" element={<ExpenseDashboardCategoriesPage mode="budgets" />} />
            <Route path="/dashboard/chairman/expenses/budget-utilization" element={<ExpenseDashboardCategoriesPage mode="budget-utilization" />} />
            <Route path="/dashboard/chairman/expenses/salaries" element={<ExpenseLedgerGovReportsPage mode="salaries" />} />
            <Route path="/dashboard/chairman/expenses/ledger" element={<ExpenseLedgerGovReportsPage mode="ledger" />} />
            <Route path="/dashboard/chairman/expenses/reconciliation" element={<ExpenseLedgerGovReportsPage mode="reconciliation" />} />
            <Route path="/dashboard/chairman/expenses/reports" element={<ExpenseLedgerGovReportsPage mode="reports" />} />
            <Route path="/dashboard/chairman/expenses/settings" element={<ExpenseLedgerGovReportsPage mode="settings" />} />
            <Route path="/dashboard/chairman/expenses/history" element={<ExpenseLedgerGovReportsPage mode="history" />} />

            {/* 11. Complete Communication, Messaging, Circulars, Complaints, PTMs & Notification System (34 Dedicated Modules) */}
            <Route path="/dashboard/chairman/communication" element={<CommOverviewMessagingPage mode="overview" />} />
            <Route path="/dashboard/chairman/communication/overview" element={<CommOverviewMessagingPage mode="overview" />} />
            <Route path="/dashboard/chairman/communication/messaging" element={<CommOverviewMessagingPage mode="messaging" />} />
            <Route path="/dashboard/chairman/communication/inbox" element={<CommOverviewMessagingPage mode="inbox" />} />
            <Route path="/dashboard/chairman/communication/sent" element={<CommOverviewMessagingPage mode="sent" />} />
            <Route path="/dashboard/chairman/communication/compose" element={<CommOverviewMessagingPage mode="compose" />} />
            <Route path="/dashboard/chairman/communication/groups" element={<CommOverviewMessagingPage mode="groups" />} />
            <Route path="/dashboard/chairman/communication/circulars" element={<CommCircularsNoticesPage mode="circulars" />} />
            <Route path="/dashboard/chairman/communication/create-circular" element={<CommCircularsNoticesPage mode="create-circular" />} />
            <Route path="/dashboard/chairman/communication/announcements" element={<CommCircularsNoticesPage mode="announcements" />} />
            <Route path="/dashboard/chairman/communication/class-announcements" element={<CommCircularsNoticesPage mode="class-announcements" />} />
            <Route path="/dashboard/chairman/communication/notice-board" element={<CommCircularsNoticesPage mode="notice-board" />} />
            <Route path="/dashboard/chairman/communication/emergency" element={<CommCircularsNoticesPage mode="emergency" />} />
            <Route path="/dashboard/chairman/communication/parent-comm" element={<CommStakeholderChannelsPage mode="parent-comm" />} />
            <Route path="/dashboard/chairman/communication/student-comm" element={<CommStakeholderChannelsPage mode="student-comm" />} />
            <Route path="/dashboard/chairman/communication/faculty-comm" element={<CommStakeholderChannelsPage mode="faculty-comm" />} />
            <Route path="/dashboard/chairman/communication/parent-teacher" element={<CommOverviewMessagingPage mode="pt-comm" />} />
            <Route path="/dashboard/chairman/communication/complaints" element={<CommComplaintsFeedbackPage mode="complaints" />} />
            <Route path="/dashboard/chairman/communication/submit-complaint" element={<CommComplaintsFeedbackPage mode="submit-complaint" />} />
            <Route path="/dashboard/chairman/communication/complaint-tracking" element={<CommComplaintsFeedbackPage mode="complaint-tracking" />} />
            <Route path="/dashboard/chairman/communication/complaint-assignment" element={<CommComplaintsFeedbackPage mode="complaint-assign" />} />
            <Route path="/dashboard/chairman/communication/complaint-resolution" element={<CommComplaintsFeedbackPage mode="complaint-resolve" />} />
            <Route path="/dashboard/chairman/communication/feedback" element={<CommComplaintsFeedbackPage mode="feedback" />} />
            <Route path="/dashboard/chairman/communication/feedback-review" element={<CommComplaintsFeedbackPage mode="feedback-review" />} />
            <Route path="/dashboard/chairman/communication/appointments" element={<CommAppointmentsPtmsPage mode="appointments" />} />
            <Route path="/dashboard/chairman/communication/request-appointment" element={<CommAppointmentsPtmsPage mode="request-appointment" />} />
            <Route path="/dashboard/chairman/communication/ptms" element={<CommAppointmentsPtmsPage mode="ptms" />} />
            <Route path="/dashboard/chairman/communication/meeting-schedule" element={<CommAppointmentsPtmsPage mode="ptm-schedule" />} />
            <Route path="/dashboard/chairman/communication/meeting-attendance" element={<CommAppointmentsPtmsPage mode="ptm-attendance" />} />
            <Route path="/dashboard/chairman/communication/email" element={<CommEmailReportsGovPage mode="email" />} />
            <Route path="/dashboard/chairman/communication/email-templates" element={<CommEmailReportsGovPage mode="email-templates" />} />
            <Route path="/dashboard/chairman/communication/notifications" element={<CommEmailReportsGovPage mode="notifications" />} />
            <Route path="/dashboard/chairman/communication/reports" element={<CommEmailReportsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/communication/settings" element={<CommEmailReportsGovPage mode="settings" />} />
            <Route path="/dashboard/chairman/communication/activity" element={<CommEmailReportsGovPage mode="activity" />} />

            {/* 12. Complaints & Grievances Aliases */}
            <Route path="/dashboard/chairman/complaints" element={<CommComplaintsFeedbackPage mode="complaints" />} />
            <Route path="/dashboard/chairman/complaints/unresolved" element={<CommComplaintsFeedbackPage mode="complaint-assign" />} />

            {/* 12B. Complete Events, Activities, Sports, Cultural, Calendar & Clubs (37 Dedicated Modules) */}
            <Route path="/dashboard/chairman/events" element={<EventsDashboardPlannerPage mode="overview" />} />
            <Route path="/dashboard/chairman/events/overview" element={<EventsDashboardPlannerPage mode="overview" />} />
            <Route path="/dashboard/chairman/events/all" element={<EventsDashboardPlannerPage mode="all" />} />
            <Route path="/dashboard/chairman/events/create" element={<EventsDashboardPlannerPage mode="create" />} />
            <Route path="/dashboard/chairman/events/categories" element={<EventsDashboardPlannerPage mode="categories" />} />
            <Route path="/dashboard/chairman/events/calendar" element={<EventsDashboardPlannerPage mode="calendar" />} />
            <Route path="/dashboard/chairman/events/upcoming" element={<EventsDashboardPlannerPage mode="upcoming" />} />
            <Route path="/dashboard/chairman/events/ongoing" element={<EventsDashboardPlannerPage mode="ongoing" />} />
            <Route path="/dashboard/chairman/events/completed" element={<EventsDashboardPlannerPage mode="completed" />} />
            <Route path="/dashboard/chairman/events/drafts" element={<EventsDashboardPlannerPage mode="drafts" />} />
            <Route path="/dashboard/chairman/events/approval" element={<EventsDashboardPlannerPage mode="approval" />} />
            <Route path="/dashboard/chairman/events/publication" element={<EventsDashboardPlannerPage mode="publication" />} />
            <Route path="/dashboard/chairman/events/registration" element={<EventsRegVenuesTasksPage mode="registration" />} />
            <Route path="/dashboard/chairman/events/student-registrations" element={<EventsRegVenuesTasksPage mode="student-reg" />} />
            <Route path="/dashboard/chairman/events/team-registration" element={<EventsRegVenuesTasksPage mode="team-reg" />} />
            <Route path="/dashboard/chairman/events/participants" element={<EventsRegVenuesTasksPage mode="participants" />} />
            <Route path="/dashboard/chairman/events/coordinators" element={<EventsRegVenuesTasksPage mode="coordinators" />} />
            <Route path="/dashboard/chairman/events/venues" element={<EventsRegVenuesTasksPage mode="venues" />} />
            <Route path="/dashboard/chairman/events/schedule" element={<EventsRegVenuesTasksPage mode="schedule" />} />
            <Route path="/dashboard/chairman/events/tasks" element={<EventsRegVenuesTasksPage mode="tasks" />} />
            <Route path="/dashboard/chairman/events/sports" element={<EventsProgramsClubsPage mode="sports" />} />
            <Route path="/dashboard/chairman/events/cultural" element={<EventsProgramsClubsPage mode="cultural" />} />
            <Route path="/dashboard/chairman/events/academic-competitions" element={<EventsProgramsClubsPage mode="academic-comp" />} />
            <Route path="/dashboard/chairman/events/technical" element={<EventsProgramsClubsPage mode="technical" />} />
            <Route path="/dashboard/chairman/events/workshops" element={<EventsProgramsClubsPage mode="workshops" />} />
            <Route path="/dashboard/chairman/events/guest-lectures" element={<EventsProgramsClubsPage mode="guest-lectures" />} />
            <Route path="/dashboard/chairman/events/visits" element={<EventsProgramsClubsPage mode="visits" />} />
            <Route path="/dashboard/chairman/events/clubs" element={<EventsProgramsClubsPage mode="clubs" />} />
            <Route path="/dashboard/chairman/events/attendance" element={<EventsAttResultsCertGalleryPage mode="attendance" />} />
            <Route path="/dashboard/chairman/events/results" element={<EventsAttResultsCertGalleryPage mode="results" />} />
            <Route path="/dashboard/chairman/events/certificates" element={<EventsAttResultsCertGalleryPage mode="certificates" />} />
            <Route path="/dashboard/chairman/events/gallery" element={<EventsAttResultsCertGalleryPage mode="gallery" />} />
            <Route path="/dashboard/chairman/events/budget" element={<EventsFinanceReportsGovPage mode="budget" />} />
            <Route path="/dashboard/chairman/events/sponsorships" element={<EventsFinanceReportsGovPage mode="sponsorships" />} />
            <Route path="/dashboard/chairman/events/feedback" element={<EventsFinanceReportsGovPage mode="feedback" />} />
            <Route path="/dashboard/chairman/events/reports" element={<EventsFinanceReportsGovPage mode="reports" />} />
            <Route path="/dashboard/chairman/events/settings" element={<EventsFinanceReportsGovPage mode="settings" />} />
            <Route path="/dashboard/chairman/events/activity" element={<EventsFinanceReportsGovPage mode="activity" />} />

            {/* 12B. Library Management (34 Modules) */}
            <Route path="/dashboard/chairman/library/overview" element={<LibOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/chairman/library/catalogue" element={<LibCatalogTaxonomiesPage mode="catalogue" />} />
            <Route path="/dashboard/chairman/library/add-book" element={<LibCatalogTaxonomiesPage mode="add-book" />} />
            <Route path="/dashboard/chairman/library/categories" element={<LibCatalogTaxonomiesPage mode="categories" />} />
            <Route path="/dashboard/chairman/library/authors" element={<LibCatalogTaxonomiesPage mode="authors" />} />
            <Route path="/dashboard/chairman/library/inventory" element={<LibInventoryCopiesPage mode="inventory" />} />
            <Route path="/dashboard/chairman/library/copies" element={<LibInventoryCopiesPage mode="copies" />} />
            <Route path="/dashboard/chairman/library/barcodes" element={<LibInventoryCopiesPage mode="barcodes" />} />
            <Route path="/dashboard/chairman/library/audits" element={<LibInventoryCopiesPage mode="audits" />} />
            <Route path="/dashboard/chairman/library/issue" element={<LibCirculationDeskPage mode="issue" />} />
            <Route path="/dashboard/chairman/library/issue-student" element={<LibCirculationDeskPage mode="issue-student" />} />
            <Route path="/dashboard/chairman/library/issue-faculty" element={<LibCirculationDeskPage mode="issue-faculty" />} />
            <Route path="/dashboard/chairman/library/issued" element={<LibCirculationDeskPage mode="issued" />} />
            <Route path="/dashboard/chairman/library/returns" element={<LibCirculationDeskPage mode="returns" />} />
            <Route path="/dashboard/chairman/library/renewals" element={<LibCirculationDeskPage mode="renewals" />} />
            <Route path="/dashboard/chairman/library/reservations" element={<LibReservationsOverdueFinesPage mode="reservations" />} />
            <Route path="/dashboard/chairman/library/queue" element={<LibReservationsOverdueFinesPage mode="queue" />} />
            <Route path="/dashboard/chairman/library/overdue" element={<LibReservationsOverdueFinesPage mode="overdue" />} />
            <Route path="/dashboard/chairman/library/fines" element={<LibReservationsOverdueFinesPage mode="fines" />} />
            <Route path="/dashboard/chairman/library/fine-collection" element={<LibReservationsOverdueFinesPage mode="fine-collection" />} />
            <Route path="/dashboard/chairman/library/waivers" element={<LibReservationsOverdueFinesPage mode="waivers" />} />
            <Route path="/dashboard/chairman/library/lost" element={<LibInventoryCopiesPage mode="lost" />} />
            <Route path="/dashboard/chairman/library/damaged" element={<LibInventoryCopiesPage mode="damaged" />} />
            <Route path="/dashboard/chairman/library/student-accounts" element={<LibMembersDigitalAttendancePage mode="student-accounts" />} />
            <Route path="/dashboard/chairman/library/faculty-accounts" element={<LibMembersDigitalAttendancePage mode="faculty-accounts" />} />
            <Route path="/dashboard/chairman/library/membership" element={<LibMembersDigitalAttendancePage mode="membership" />} />
            <Route path="/dashboard/chairman/library/policies" element={<LibMembersDigitalAttendancePage mode="policies" />} />
            <Route path="/dashboard/chairman/library/digital-library" element={<LibMembersDigitalAttendancePage mode="digital-library" />} />
            <Route path="/dashboard/chairman/library/ebooks" element={<LibMembersDigitalAttendancePage mode="ebooks" />} />
            <Route path="/dashboard/chairman/library/reference-materials" element={<LibMembersDigitalAttendancePage mode="reference-materials" />} />
            <Route path="/dashboard/chairman/library/attendance" element={<LibMembersDigitalAttendancePage mode="attendance" />} />
            <Route path="/dashboard/chairman/library/reading-room" element={<LibMembersDigitalAttendancePage mode="reading-room" />} />
            <Route path="/dashboard/chairman/library/reports" element={<LibOverviewSettingsPage mode="reports" />} />
            <Route path="/dashboard/chairman/library/settings" element={<LibOverviewSettingsPage mode="settings" />} />

            {/* 12C. Transport Management (32 Modules) */}
            <Route path="/dashboard/chairman/transport/overview" element={<TransOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/chairman/transport/settings" element={<TransOverviewSettingsPage mode="settings" />} />
            <Route path="/dashboard/chairman/transport/vehicles" element={<TransVehiclesDocsPage mode="vehicles" />} />
            <Route path="/dashboard/chairman/transport/add-vehicle" element={<TransVehiclesDocsPage mode="add-vehicle" />} />
            <Route path="/dashboard/chairman/transport/categories" element={<TransVehiclesDocsPage mode="categories" />} />
            <Route path="/dashboard/chairman/transport/documents" element={<TransVehiclesDocsPage mode="documents" />} />
            <Route path="/dashboard/chairman/transport/fitness" element={<TransVehiclesDocsPage mode="fitness" />} />
            <Route path="/dashboard/chairman/transport/drivers" element={<TransDriversStaffRoutesPage mode="drivers" />} />
            <Route path="/dashboard/chairman/transport/add-driver" element={<TransDriversStaffRoutesPage mode="add-driver" />} />
            <Route path="/dashboard/chairman/transport/conductors" element={<TransDriversStaffRoutesPage mode="conductors" />} />
            <Route path="/dashboard/chairman/transport/staff" element={<TransDriversStaffRoutesPage mode="staff" />} />
            <Route path="/dashboard/chairman/transport/routes" element={<TransDriversStaffRoutesPage mode="routes" />} />
            <Route path="/dashboard/chairman/transport/create-route" element={<TransDriversStaffRoutesPage mode="create-route" />} />
            <Route path="/dashboard/chairman/transport/stops" element={<TransDriversStaffRoutesPage mode="stops" />} />
            <Route path="/dashboard/chairman/transport/pickup-points" element={<TransDriversStaffRoutesPage mode="pickup-points" />} />
            <Route path="/dashboard/chairman/transport/route-assignments" element={<TransDriversStaffRoutesPage mode="route-assignments" />} />
            <Route path="/dashboard/chairman/transport/applications" element={<TransAppsCapacityFeesPage mode="applications" />} />
            <Route path="/dashboard/chairman/transport/approve" element={<TransAppsCapacityFeesPage mode="approve" />} />
            <Route path="/dashboard/chairman/transport/student-assignments" element={<TransAppsCapacityFeesPage mode="student-assignments" />} />
            <Route path="/dashboard/chairman/transport/faculty-assignments" element={<TransAppsCapacityFeesPage mode="faculty-assignments" />} />
            <Route path="/dashboard/chairman/transport/capacity" element={<TransAppsCapacityFeesPage mode="capacity" />} />
            <Route path="/dashboard/chairman/transport/fees" element={<TransAppsCapacityFeesPage mode="fees" />} />
            <Route path="/dashboard/chairman/transport/fee-collection" element={<TransAppsCapacityFeesPage mode="fee-collection" />} />
            <Route path="/dashboard/chairman/transport/attendance" element={<TransTripsMaintFuelComplaintsPage mode="attendance" />} />
            <Route path="/dashboard/chairman/transport/trips" element={<TransTripsMaintFuelComplaintsPage mode="trips" />} />
            <Route path="/dashboard/chairman/transport/maintenance" element={<TransTripsMaintFuelComplaintsPage mode="maintenance" />} />
            <Route path="/dashboard/chairman/transport/fuel" element={<TransTripsMaintFuelComplaintsPage mode="fuel" />} />
            <Route path="/dashboard/chairman/transport/expenses" element={<TransTripsMaintFuelComplaintsPage mode="expenses" />} />
            <Route path="/dashboard/chairman/transport/complaints" element={<TransTripsMaintFuelComplaintsPage mode="complaints" />} />
            <Route path="/dashboard/chairman/transport/notifications" element={<TransOverviewSettingsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/transport/reports" element={<TransOverviewSettingsPage mode="reports" />} />
            <Route path="/dashboard/chairman/transport/activity" element={<TransOverviewSettingsPage mode="activity" />} />

            {/* 12B. Hostel & Accommodation Management (38 Modules) */}
            <Route path="/dashboard/chairman/hostel/overview" element={<HostelOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/chairman/hostel/settings" element={<HostelOverviewSettingsPage mode="settings" />} />
            <Route path="/dashboard/chairman/hostel/buildings" element={<HostelInfraRoomsBedsPage mode="buildings" />} />
            <Route path="/dashboard/chairman/hostel/add-hostel" element={<HostelInfraRoomsBedsPage mode="add-hostel" />} />
            <Route path="/dashboard/chairman/hostel/blocks" element={<HostelInfraRoomsBedsPage mode="blocks" />} />
            <Route path="/dashboard/chairman/hostel/floors" element={<HostelInfraRoomsBedsPage mode="floors" />} />
            <Route path="/dashboard/chairman/hostel/rooms" element={<HostelInfraRoomsBedsPage mode="rooms" />} />
            <Route path="/dashboard/chairman/hostel/add-room" element={<HostelInfraRoomsBedsPage mode="add-room" />} />
            <Route path="/dashboard/chairman/hostel/beds" element={<HostelInfraRoomsBedsPage mode="beds" />} />
            <Route path="/dashboard/chairman/hostel/availability" element={<HostelInfraRoomsBedsPage mode="availability" />} />
            <Route path="/dashboard/chairman/hostel/capacity" element={<HostelInfraRoomsBedsPage mode="capacity" />} />
            <Route path="/dashboard/chairman/hostel/applications" element={<HostelAppsAllocTransferVacatePage mode="applications" />} />
            <Route path="/dashboard/chairman/hostel/approve" element={<HostelAppsAllocTransferVacatePage mode="approve" />} />
            <Route path="/dashboard/chairman/hostel/allocations" element={<HostelAppsAllocTransferVacatePage mode="allocations" />} />
            <Route path="/dashboard/chairman/hostel/profiles" element={<HostelAppsAllocTransferVacatePage mode="profiles" />} />
            <Route path="/dashboard/chairman/hostel/transfers" element={<HostelAppsAllocTransferVacatePage mode="transfers" />} />
            <Route path="/dashboard/chairman/hostel/vacating" element={<HostelAppsAllocTransferVacatePage mode="vacating" />} />
            <Route path="/dashboard/chairman/hostel/wardens" element={<HostelStaffAttOutpassVisitorPage mode="wardens" />} />
            <Route path="/dashboard/chairman/hostel/staff" element={<HostelStaffAttOutpassVisitorPage mode="staff" />} />
            <Route path="/dashboard/chairman/hostel/attendance" element={<HostelStaffAttOutpassVisitorPage mode="attendance" />} />
            <Route path="/dashboard/chairman/hostel/leaves-outpass" element={<HostelStaffAttOutpassVisitorPage mode="leaves-outpass" />} />
            <Route path="/dashboard/chairman/hostel/parent-consent" element={<HostelStaffAttOutpassVisitorPage mode="parent-consent" />} />
            <Route path="/dashboard/chairman/hostel/visitors" element={<HostelStaffAttOutpassVisitorPage mode="visitors" />} />
            <Route path="/dashboard/chairman/hostel/visitor-gate" element={<HostelStaffAttOutpassVisitorPage mode="visitor-gate" />} />
            <Route path="/dashboard/chairman/hostel/mess" element={<HostelMessFeesSafetyPage mode="mess" />} />
            <Route path="/dashboard/chairman/hostel/mess-menu" element={<HostelMessFeesSafetyPage mode="mess-menu" />} />
            <Route path="/dashboard/chairman/hostel/mess-attendance" element={<HostelMessFeesSafetyPage mode="mess-attendance" />} />
            <Route path="/dashboard/chairman/hostel/mess-feedback" element={<HostelMessFeesSafetyPage mode="mess-feedback" />} />
            <Route path="/dashboard/chairman/hostel/fees" element={<HostelMessFeesSafetyPage mode="fees" />} />
            <Route path="/dashboard/chairman/hostel/fee-collection" element={<HostelMessFeesSafetyPage mode="fee-collection" />} />
            <Route path="/dashboard/chairman/hostel/expenses" element={<HostelMessFeesSafetyPage mode="expenses" />} />
            <Route path="/dashboard/chairman/hostel/maintenance" element={<HostelMessFeesSafetyPage mode="maintenance" />} />
            <Route path="/dashboard/chairman/hostel/complaints" element={<HostelMessFeesSafetyPage mode="complaints" />} />
            <Route path="/dashboard/chairman/hostel/discipline" element={<HostelMessFeesSafetyPage mode="discipline" />} />
            <Route path="/dashboard/chairman/hostel/safety" element={<HostelMessFeesSafetyPage mode="safety" />} />
            <Route path="/dashboard/chairman/hostel/notifications" element={<HostelOverviewSettingsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/hostel/reports" element={<HostelOverviewSettingsPage mode="reports" />} />
            <Route path="/dashboard/chairman/hostel/activity" element={<HostelOverviewSettingsPage mode="activity" />} />

            {/* 12C. Inventory & Asset Management (42 Modules) */}
            <Route path="/dashboard/chairman/inventory/overview" element={<InvOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/chairman/inventory/settings" element={<InvOverviewSettingsPage mode="settings" />} />
            <Route path="/dashboard/chairman/inventory/categories" element={<InvCategoriesLocationsAssetsPage mode="categories" />} />
            <Route path="/dashboard/chairman/inventory/subcategories" element={<InvCategoriesLocationsAssetsPage mode="subcategories" />} />
            <Route path="/dashboard/chairman/inventory/asset-register" element={<InvCategoriesLocationsAssetsPage mode="asset-register" />} />
            <Route path="/dashboard/chairman/inventory/add-asset" element={<InvCategoriesLocationsAssetsPage mode="add-asset" />} />
            <Route path="/dashboard/chairman/inventory/asset-details" element={<InvCategoriesLocationsAssetsPage mode="asset-details" />} />
            <Route path="/dashboard/chairman/inventory/locations" element={<InvCategoriesLocationsAssetsPage mode="locations" />} />
            <Route path="/dashboard/chairman/inventory/dept-allocation" element={<InvCategoriesLocationsAssetsPage mode="dept-allocation" />} />
            <Route path="/dashboard/chairman/inventory/stock" element={<InvStockMovementsQrPage mode="stock" />} />
            <Route path="/dashboard/chairman/inventory/add-stock" element={<InvStockMovementsQrPage mode="add-stock" />} />
            <Route path="/dashboard/chairman/inventory/stock-receipts" element={<InvStockMovementsQrPage mode="stock-receipts" />} />
            <Route path="/dashboard/chairman/inventory/stock-issues" element={<InvStockMovementsQrPage mode="stock-issues" />} />
            <Route path="/dashboard/chairman/inventory/stock-returns" element={<InvStockMovementsQrPage mode="stock-returns" />} />
            <Route path="/dashboard/chairman/inventory/stock-transfers" element={<InvStockMovementsQrPage mode="stock-transfers" />} />
            <Route path="/dashboard/chairman/inventory/assignments" element={<InvStockMovementsQrPage mode="assignments" />} />
            <Route path="/dashboard/chairman/inventory/returns" element={<InvStockMovementsQrPage mode="returns" />} />
            <Route path="/dashboard/chairman/inventory/qr-barcodes" element={<InvStockMovementsQrPage mode="qr-barcodes" />} />
            <Route path="/dashboard/chairman/inventory/labels" element={<InvStockMovementsQrPage mode="labels" />} />
            <Route path="/dashboard/chairman/inventory/purchase-requests" element={<InvProcurementVendorsInvoicesPage mode="purchase-requests" />} />
            <Route path="/dashboard/chairman/inventory/purchase-approval" element={<InvProcurementVendorsInvoicesPage mode="purchase-approval" />} />
            <Route path="/dashboard/chairman/inventory/purchase-orders" element={<InvProcurementVendorsInvoicesPage mode="purchase-orders" />} />
            <Route path="/dashboard/chairman/inventory/vendors" element={<InvProcurementVendorsInvoicesPage mode="vendors" />} />
            <Route path="/dashboard/chairman/inventory/goods-receipts" element={<InvProcurementVendorsInvoicesPage mode="goods-receipts" />} />
            <Route path="/dashboard/chairman/inventory/invoices" element={<InvProcurementVendorsInvoicesPage mode="invoices" />} />
            <Route path="/dashboard/chairman/inventory/warranty" element={<InvMaintOpsSpecializedPage mode="warranty" />} />
            <Route path="/dashboard/chairman/inventory/maintenance" element={<InvMaintOpsSpecializedPage mode="maintenance" />} />
            <Route path="/dashboard/chairman/inventory/repairs" element={<InvMaintOpsSpecializedPage mode="repairs" />} />
            <Route path="/dashboard/chairman/inventory/damaged" element={<InvMaintOpsSpecializedPage mode="damaged" />} />
            <Route path="/dashboard/chairman/inventory/lost" element={<InvMaintOpsSpecializedPage mode="lost" />} />
            <Route path="/dashboard/chairman/inventory/disposal" element={<InvMaintOpsSpecializedPage mode="disposal" />} />
            <Route path="/dashboard/chairman/inventory/audits" element={<InvMaintOpsSpecializedPage mode="audits" />} />
            <Route path="/dashboard/chairman/inventory/consumables" element={<InvMaintOpsSpecializedPage mode="consumables" />} />
            <Route path="/dashboard/chairman/inventory/lab-equipment" element={<InvMaintOpsSpecializedPage mode="lab-equipment" />} />
            <Route path="/dashboard/chairman/inventory/it-assets" element={<InvMaintOpsSpecializedPage mode="it-assets" />} />
            <Route path="/dashboard/chairman/inventory/furniture" element={<InvMaintOpsSpecializedPage mode="furniture" />} />
            <Route path="/dashboard/chairman/inventory/sports" element={<InvMaintOpsSpecializedPage mode="sports" />} />
            <Route path="/dashboard/chairman/inventory/hostel-assets" element={<InvMaintOpsSpecializedPage mode="hostel-assets" />} />
            <Route path="/dashboard/chairman/inventory/library-assets" element={<InvMaintOpsSpecializedPage mode="library-assets" />} />
            <Route path="/dashboard/chairman/inventory/notifications" element={<InvOverviewSettingsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/inventory/reports" element={<InvOverviewSettingsPage mode="reports" />} />
            <Route path="/dashboard/chairman/inventory/activity" element={<InvOverviewSettingsPage mode="activity" />} />

            {/* 12D. Human Resources & Staff Administration (43 Modules) */}
            <Route path="/dashboard/chairman/hr/overview" element={<HrOverviewSettingsReportsPage mode="overview" />} />
            <Route path="/dashboard/chairman/hr/settings" element={<HrOverviewSettingsReportsPage mode="settings" />} />
            <Route path="/dashboard/chairman/hr/directory" element={<HrDirectoryProfilesOrgPage mode="directory" />} />
            <Route path="/dashboard/chairman/hr/add-employee" element={<HrDirectoryProfilesOrgPage mode="add-employee" />} />
            <Route path="/dashboard/chairman/hr/profiles" element={<HrDirectoryProfilesOrgPage mode="profiles" />} />
            <Route path="/dashboard/chairman/hr/categories" element={<HrDirectoryProfilesOrgPage mode="categories" />} />
            <Route path="/dashboard/chairman/hr/departments" element={<HrDirectoryProfilesOrgPage mode="departments" />} />
            <Route path="/dashboard/chairman/hr/designations" element={<HrDirectoryProfilesOrgPage mode="designations" />} />
            <Route path="/dashboard/chairman/hr/branch-assignments" element={<HrDirectoryProfilesOrgPage mode="branch-assignments" />} />
            <Route path="/dashboard/chairman/hr/department-assignments" element={<HrDirectoryProfilesOrgPage mode="department-assignments" />} />
            <Route path="/dashboard/chairman/hr/recruitment" element={<HrRecruitmentOnboardingContractsPage mode="recruitment" />} />
            <Route path="/dashboard/chairman/hr/vacancies" element={<HrRecruitmentOnboardingContractsPage mode="vacancies" />} />
            <Route path="/dashboard/chairman/hr/applications" element={<HrRecruitmentOnboardingContractsPage mode="applications" />} />
            <Route path="/dashboard/chairman/hr/shortlisting" element={<HrRecruitmentOnboardingContractsPage mode="shortlisting" />} />
            <Route path="/dashboard/chairman/hr/interviews" element={<HrRecruitmentOnboardingContractsPage mode="interviews" />} />
            <Route path="/dashboard/chairman/hr/selection" element={<HrRecruitmentOnboardingContractsPage mode="selection" />} />
            <Route path="/dashboard/chairman/hr/onboarding" element={<HrRecruitmentOnboardingContractsPage mode="onboarding" />} />
            <Route path="/dashboard/chairman/hr/contracts" element={<HrRecruitmentOnboardingContractsPage mode="contracts" />} />
            <Route path="/dashboard/chairman/hr/documents" element={<HrDocsAccountsTransfersSalaryPage mode="documents" />} />
            <Route path="/dashboard/chairman/hr/qualifications" element={<HrDocsAccountsTransfersSalaryPage mode="qualifications" />} />
            <Route path="/dashboard/chairman/hr/verification" element={<HrDocsAccountsTransfersSalaryPage mode="verification" />} />
            <Route path="/dashboard/chairman/hr/accounts" element={<HrDocsAccountsTransfersSalaryPage mode="accounts" />} />
            <Route path="/dashboard/chairman/hr/status" element={<HrDocsAccountsTransfersSalaryPage mode="status" />} />
            <Route path="/dashboard/chairman/hr/transfers" element={<HrDocsAccountsTransfersSalaryPage mode="transfers" />} />
            <Route path="/dashboard/chairman/hr/promotions" element={<HrDocsAccountsTransfersSalaryPage mode="promotions" />} />
            <Route path="/dashboard/chairman/hr/salary-structure" element={<HrDocsAccountsTransfersSalaryPage mode="salary-structure" />} />
            <Route path="/dashboard/chairman/hr/payroll" element={<HrDocsAccountsTransfersSalaryPage mode="payroll" />} />
            <Route path="/dashboard/chairman/hr/salary-revisions" element={<HrDocsAccountsTransfersSalaryPage mode="salary-revisions" />} />
            <Route path="/dashboard/chairman/hr/attendance" element={<HrAttLeaveWorkPerfExitPage mode="attendance" />} />
            <Route path="/dashboard/chairman/hr/leave" element={<HrAttLeaveWorkPerfExitPage mode="leave" />} />
            <Route path="/dashboard/chairman/hr/workload" element={<HrAttLeaveWorkPerfExitPage mode="workload" />} />
            <Route path="/dashboard/chairman/hr/performance" element={<HrAttLeaveWorkPerfExitPage mode="performance" />} />
            <Route path="/dashboard/chairman/hr/training" element={<HrAttLeaveWorkPerfExitPage mode="training" />} />
            <Route path="/dashboard/chairman/hr/grievances" element={<HrAttLeaveWorkPerfExitPage mode="grievances" />} />
            <Route path="/dashboard/chairman/hr/discipline" element={<HrAttLeaveWorkPerfExitPage mode="discipline" />} />
            <Route path="/dashboard/chairman/hr/benefits" element={<HrAttLeaveWorkPerfExitPage mode="benefits" />} />
            <Route path="/dashboard/chairman/hr/resignation" element={<HrAttLeaveWorkPerfExitPage mode="resignation" />} />
            <Route path="/dashboard/chairman/hr/retirement" element={<HrAttLeaveWorkPerfExitPage mode="retirement" />} />
            <Route path="/dashboard/chairman/hr/termination" element={<HrAttLeaveWorkPerfExitPage mode="termination" />} />
            <Route path="/dashboard/chairman/hr/clearance" element={<HrAttLeaveWorkPerfExitPage mode="clearance" />} />
            <Route path="/dashboard/chairman/hr/reports" element={<HrOverviewSettingsReportsPage mode="reports" />} />
            <Route path="/dashboard/chairman/hr/notifications" element={<HrOverviewSettingsReportsPage mode="notifications" />} />
            <Route path="/dashboard/chairman/hr/activity" element={<HrOverviewSettingsReportsPage mode="activity" />} />

            {/* 13. College Publications */}
            <Route path="/dashboard/chairman/publications/toppers" element={<ChairmanPublicationsCentre mode="toppers" />} />
            <Route path="/dashboard/chairman/publications/achievements" element={<ChairmanPublicationsCentre mode="achievements" />} />
            <Route path="/dashboard/chairman/publications/news" element={<ChairmanPublicationsCentre mode="news" />} />
            <Route path="/dashboard/chairman/publications/gallery" element={<ChairmanPublicationsCentre mode="gallery" />} />

            {/* 14. Complete Website Content Management System (Prompt 1 Dedicated Pages + CMS) */}
            <Route path="/admin/website" element={<CmsOverviewPagesBuilderWorkspace mode="dashboard" />} />
            <Route path="/admin/website/pages" element={<CmsOverviewPagesBuilderWorkspace mode="pages" />} />
            <Route path="/admin/website/page-builder" element={<CmsOverviewPagesBuilderWorkspace mode="page-builder" />} />
            <Route path="/admin/website/revisions" element={<CmsOverviewPagesBuilderWorkspace mode="revisions" />} />
            <Route path="/admin/website/homepage" element={<HomepageOverviewPage />} />
            <Route path="/admin/website/homepage/overview" element={<HomepageOverviewPage />} />
            <Route path="/admin/website/homepage/sections" element={<HomepageSectionManagerPage />} />
            <Route path="/admin/website/homepage/hero" element={<HomepageSectionEditorPage sectionKey="hero" />} />
            <Route path="/admin/website/homepage/principal-message" element={<HomepageSectionEditorPage sectionKey="principal_message" />} />
            <Route path="/admin/website/homepage/chairman-message" element={<HomepageSectionEditorPage sectionKey="chairman_message" />} />
            <Route path="/admin/website/homepage/vision-mission" element={<HomepageSectionEditorPage sectionKey="vision_mission" />} />
            <Route path="/admin/website/homepage/introduction" element={<HomepageSectionEditorPage sectionKey="about" />} />
            <Route path="/admin/website/homepage/statistics" element={<HomepageSectionEditorPage sectionKey="stats" />} />
            <Route path="/admin/website/homepage/programs" element={<HomepageSectionEditorPage sectionKey="branches" />} />
            <Route path="/admin/website/homepage/faculty-spotlight" element={<HomepageSectionEditorPage sectionKey="faculty_highlights" />} />
            <Route path="/admin/website/homepage/student-features" element={<HomepageSectionEditorPage sectionKey="student_features" />} />
            <Route path="/admin/website/homepage/facilities" element={<HomepageSectionEditorPage sectionKey="facilities" />} />
            <Route path="/admin/website/homepage/gallery" element={<HomepageSectionEditorPage sectionKey="gallery" />} />
            <Route path="/admin/website/homepage/events" element={<HomepageSectionEditorPage sectionKey="events" />} />
            <Route path="/admin/website/homepage/calendar" element={<HomepageSectionEditorPage sectionKey="calendar" />} />
            <Route path="/admin/website/homepage/resources" element={<HomepageSectionEditorPage sectionKey="quick_resources" />} />
            <Route path="/admin/website/homepage/campus-life" element={<HomepageSectionEditorPage sectionKey="campus_life" />} />
            <Route path="/admin/website/homepage/portal-links" element={<HomepageSectionEditorPage sectionKey="portal_quick_links" />} />
            <Route path="/admin/website/homepage/faq" element={<HomepageSectionEditorPage sectionKey="faq" />} />
            <Route path="/admin/website/homepage/news-placement" element={<HomepageSectionEditorPage sectionKey="news" />} />
            <Route path="/admin/website/homepage/achievements" element={<HomepageSectionEditorPage sectionKey="achievements" />} />
            <Route path="/admin/website/homepage/testimonials" element={<HomepageSectionEditorPage sectionKey="reviews" />} />
            <Route path="/admin/website/homepage/admission-info" element={<HomepageSectionEditorPage sectionKey="admission_info" />} />
            <Route path="/admin/website/homepage/admission-cta" element={<HomepageSectionEditorPage sectionKey="admissions_cta" />} />
            <Route path="/admin/website/homepage/newsletter" element={<HomepageSectionEditorPage sectionKey="newsletter" />} />
            <Route path="/admin/website/homepage/campus-visit" element={<HomepageSectionEditorPage sectionKey="contact_cta" />} />
            <Route path="/admin/website/homepage/contact" element={<HomepageSectionEditorPage sectionKey="contact_info" />} />
            <Route path="/admin/website/homepage/section/:sectionKey" element={<HomepageSectionEditorPage />} />
            <Route path="/admin/website/homepage/preview" element={<HomepagePreviewPage />} />
            <Route path="/admin/website/homepage/versions" element={<HomepageVersionsHistoryPage mode="versions" />} />
            <Route path="/admin/website/homepage/history" element={<HomepageVersionsHistoryPage mode="history" />} />
            <Route path="/admin/website/navigation" element={<CmsNavSeoEnquiriesWorkspace mode="navigation" />} />
            <Route path="/admin/website/menus" element={<CmsNavSeoEnquiriesWorkspace mode="menus" />} />
            <Route path="/admin/website/banners" element={<CmsMediaGalleryBranchesWorkspace mode="banners" />} />
            <Route path="/admin/website/news" element={<ChairmanPublicationsCentre mode="news" />} />
            <Route path="/admin/website/announcements" element={<ChairmanPublicationsCentre mode="news" />} />
            <Route path="/admin/website/events" element={<ChairmanPublicationsCentre mode="news" />} />
            <Route path="/admin/website/gallery" element={<CmsMediaGalleryBranchesWorkspace mode="gallery" />} />
            <Route path="/admin/website/faculty" element={<CmsMediaGalleryBranchesWorkspace mode="faculty" />} />
            <Route path="/admin/website/branches" element={<CmsMediaGalleryBranchesWorkspace mode="branches" />} />
            <Route path="/admin/website/downloads" element={<CmsMediaGalleryBranchesWorkspace mode="downloads" />} />
            <Route path="/admin/website/media" element={<MediaOverviewPage mode="overview" />} />
            <Route path="/admin/website/media/overview" element={<MediaOverviewPage mode="overview" />} />
            <Route path="/admin/website/media/all" element={<MediaGalleryBrowserPage mode="all" />} />
            <Route path="/admin/website/media/upload" element={<MediaUploadWorkspacePage />} />
            <Route path="/admin/website/media/homepage" element={<MediaGalleryBrowserPage mode="homepage" />} />
            <Route path="/admin/website/media/categories" element={<MediaGalleryBrowserPage mode="categories" />} />
            <Route path="/admin/website/media/details" element={<MediaDetailsAndEditorPage mode="details" />} />
            <Route path="/admin/website/media/details/:id" element={<MediaDetailsAndEditorPage mode="details" />} />
            <Route path="/admin/website/media/editor" element={<MediaDetailsAndEditorPage mode="editor" />} />
            <Route path="/admin/website/media/editor/:id" element={<MediaDetailsAndEditorPage mode="editor" />} />
            <Route path="/admin/website/media/crop" element={<MediaDetailsAndEditorPage mode="crop" />} />
            <Route path="/admin/website/media/crop/:id" element={<MediaDetailsAndEditorPage mode="crop" />} />
            <Route path="/admin/website/media/replacements" element={<MediaAuditAndFailedPage mode="replacements" />} />
            <Route path="/admin/website/media/unused" element={<MediaGalleryBrowserPage mode="unused" />} />
            <Route path="/admin/website/media/storage" element={<MediaOverviewPage mode="storage" />} />
            <Route path="/admin/website/media/failed" element={<MediaAuditAndFailedPage mode="failed" />} />
            <Route path="/admin/website/media/settings" element={<MediaOverviewPage mode="settings" />} />
            <Route path="/admin/website/media/activity" element={<MediaAuditAndFailedPage mode="activity" />} />
            <Route path="/admin/website/updates" element={<UpdatesOverviewAndAnalyticsPage mode="overview" />} />
            <Route path="/admin/website/updates/overview" element={<UpdatesOverviewAndAnalyticsPage mode="overview" />} />
            <Route path="/admin/website/updates/all" element={<UpdatesDirectoryPage mode="all" />} />
            <Route path="/admin/website/updates/create" element={<UpdateCreateEditPage />} />
            <Route path="/admin/website/updates/edit/:id" element={<UpdateCreateEditPage />} />
            <Route path="/admin/website/updates/circulars" element={<UpdatesDirectoryPage mode="circulars" />} />
            <Route path="/admin/website/updates/exams" element={<UpdatesDirectoryPage mode="exams" />} />
            <Route path="/admin/website/updates/academic" element={<UpdatesDirectoryPage mode="academic" />} />
            <Route path="/admin/website/updates/admissions" element={<UpdatesDirectoryPage mode="admissions" />} />
            <Route path="/admin/website/updates/news" element={<UpdatesDirectoryPage mode="news" />} />
            <Route path="/admin/website/updates/emergency" element={<UpdatesDirectoryPage mode="emergency" />} />
            <Route path="/admin/website/updates/featured" element={<UpdatesDirectoryPage mode="featured" />} />
            <Route path="/admin/website/updates/ticker" element={<TickerAndPlacementStudioPage mode="ticker" />} />
            <Route path="/admin/website/updates/placement" element={<TickerAndPlacementStudioPage mode="placement" />} />
            <Route path="/admin/website/updates/categories" element={<TickerAndPlacementStudioPage mode="categories" />} />
            <Route path="/admin/website/updates/scheduled" element={<UpdatesDirectoryPage mode="scheduled" />} />
            <Route path="/admin/website/updates/published" element={<UpdatesDirectoryPage mode="published" />} />
            <Route path="/admin/website/updates/expired" element={<UpdatesDirectoryPage mode="expired" />} />
            <Route path="/admin/website/updates/drafts" element={<UpdatesDirectoryPage mode="drafts" />} />
            <Route path="/admin/website/updates/history" element={<UpdatesOverviewAndAnalyticsPage mode="history" />} />
            <Route path="/admin/website/updates/analytics" element={<UpdatesOverviewAndAnalyticsPage mode="analytics" />} />
            <Route path="/admin/website/updates/settings" element={<UpdatesOverviewAndAnalyticsPage mode="settings" />} />
            <Route path="/admin/website/seo" element={<SeoOverviewAndAuditPage mode="overview" />} />
            <Route path="/admin/website/seo/overview" element={<SeoOverviewAndAuditPage mode="overview" />} />
            <Route path="/admin/website/seo/global" element={<SeoGlobalAndTechnicalPage mode="global" />} />
            <Route path="/admin/website/seo/homepage" element={<SeoPageAndContentEditorPage mode="homepage" />} />
            <Route path="/admin/website/seo/pages" element={<SeoPageAndContentEditorPage mode="pages" />} />
            <Route path="/admin/website/seo/content" element={<SeoPageAndContentEditorPage mode="content" />} />
            <Route path="/admin/website/seo/preview" element={<SeoPreviewAndSocialStudioPage mode="search-preview" />} />
            <Route path="/admin/website/seo/social" element={<SeoPreviewAndSocialStudioPage mode="social" />} />
            <Route path="/admin/website/seo/open-graph" element={<SeoPreviewAndSocialStudioPage mode="open-graph" />} />
            <Route path="/admin/website/seo/twitter" element={<SeoPreviewAndSocialStudioPage mode="twitter" />} />
            <Route path="/admin/website/seo/structured-data" element={<SeoPreviewAndSocialStudioPage mode="structured-data" />} />
            <Route path="/admin/website/seo/sitemap" element={<SeoGlobalAndTechnicalPage mode="sitemap" />} />
            <Route path="/admin/website/seo/robots" element={<SeoGlobalAndTechnicalPage mode="robots" />} />
            <Route path="/admin/website/seo/canonical" element={<SeoGlobalAndTechnicalPage mode="canonical" />} />
            <Route path="/admin/website/seo/redirects" element={<SeoGlobalAndTechnicalPage mode="redirects" />} />
            <Route path="/admin/website/seo/indexing" element={<SeoPageAndContentEditorPage mode="indexing" />} />
            <Route path="/admin/website/seo/broken-links" element={<SeoOverviewAndAuditPage mode="broken-links" />} />
            <Route path="/admin/website/seo/audit" element={<SeoOverviewAndAuditPage mode="audit" />} />
            <Route path="/admin/website/seo/reports" element={<SeoOverviewAndAuditPage mode="reports" />} />
            <Route path="/admin/website/seo/search-console" element={<SeoGlobalAndTechnicalPage mode="search-console" />} />
            <Route path="/admin/website/seo/history" element={<SeoOverviewAndAuditPage mode="history" />} />
            <Route path="/admin/website/seo/settings" element={<SeoGlobalAndTechnicalPage mode="settings" />} />
            {/* Website Management -> Public Pages (17 Dedicated Modules + Multi-Page CMS) */}
            <Route path="/admin/website/public-pages/all" element={<PublicPagesDirectoryPage mode="all" />} />
            <Route path="/admin/website/public-pages/create" element={<PublicPagesDirectoryPage mode="create" />} />
            <Route path="/admin/website/public-pages/drafts" element={<PublicPagesDirectoryPage mode="drafts" />} />
            <Route path="/admin/website/public-pages/published" element={<PublicPagesDirectoryPage mode="published" />} />
            <Route path="/admin/website/public-pages/scheduled" element={<PublicPagesDirectoryPage mode="scheduled" />} />
            <Route path="/admin/website/public-pages/archived" element={<PublicPagesDirectoryPage mode="archived" />} />
            <Route path="/admin/website/public-pages/templates" element={<PublicPagesDirectoryPage mode="templates" />} />
            <Route path="/admin/website/public-pages/editor" element={<PublicPageEditorWorkspace mode="editor" />} />
            <Route path="/admin/website/public-pages/editor/:id" element={<PublicPageEditorWorkspace mode="editor" />} />
            <Route path="/admin/website/public-pages/sections" element={<PublicPageEditorWorkspace mode="sections" />} />
            <Route path="/admin/website/public-pages/sections/:id" element={<PublicPageEditorWorkspace mode="sections" />} />
            <Route path="/admin/website/public-pages/layout" element={<PublicPageEditorWorkspace mode="layout" />} />
            <Route path="/admin/website/public-pages/layout/:id" element={<PublicPageEditorWorkspace mode="layout" />} />
            <Route path="/admin/website/public-pages/appearance" element={<PublicPageEditorWorkspace mode="appearance" />} />
            <Route path="/admin/website/public-pages/appearance/:id" element={<PublicPageEditorWorkspace mode="appearance" />} />
            <Route path="/admin/website/public-pages/media" element={<PublicPageMediaNavPreviewPage mode="media" />} />
            <Route path="/admin/website/public-pages/media/:id" element={<PublicPageMediaNavPreviewPage mode="media" />} />
            <Route path="/admin/website/public-pages/navigation" element={<PublicPageMediaNavPreviewPage mode="navigation" />} />
            <Route path="/admin/website/public-pages/navigation/:id" element={<PublicPageMediaNavPreviewPage mode="navigation" />} />
            <Route path="/admin/website/public-pages/preview" element={<PublicPageMediaNavPreviewPage mode="preview" />} />
            <Route path="/admin/website/public-pages/preview/:id" element={<PublicPageMediaNavPreviewPage mode="preview" />} />
            <Route path="/admin/website/public-pages/revisions" element={<PublicPageMediaNavPreviewPage mode="revisions" />} />
            <Route path="/admin/website/public-pages/revisions/:id" element={<PublicPageMediaNavPreviewPage mode="revisions" />} />
            <Route path="/admin/website/public-pages/visibility" element={<PublicPageMediaNavPreviewPage mode="visibility" />} />
            <Route path="/admin/website/public-pages/visibility/:id" element={<PublicPageMediaNavPreviewPage mode="visibility" />} />
            <Route path="/admin/website/public-pages/settings" element={<PublicPageMediaNavPreviewPage mode="settings" />} />
            <Route path="/admin/website/public-pages/settings/:id" element={<PublicPageMediaNavPreviewPage mode="settings" />} />

            <Route path="/admin/website/enquiries/overview" element={<EnquiryOverviewAndReportsPage mode="overview" />} />
            <Route path="/admin/website/enquiries/all" element={<EnquiryDirectoryPage queue="all" />} />
            <Route path="/admin/website/enquiries/contact" element={<EnquiryDirectoryPage queue="contact" />} />
            <Route path="/admin/website/enquiries/admissions" element={<EnquiryDirectoryPage queue="admission" />} />
            <Route path="/admin/website/enquiries/academic" element={<EnquiryDirectoryPage queue="academic" />} />
            <Route path="/admin/website/enquiries/parent" element={<EnquiryDirectoryPage queue="parent" />} />
            <Route path="/admin/website/enquiries/visits" element={<EnquiryDirectoryPage queue="visit" />} />
            <Route path="/admin/website/enquiries/callbacks" element={<EnquiryDirectoryPage queue="callback" />} />
            <Route path="/admin/website/enquiries/general" element={<EnquiryDirectoryPage queue="general" />} />
            <Route path="/admin/website/enquiries/pending" element={<EnquiryDirectoryPage queue="pending" />} />
            <Route path="/admin/website/enquiries/new" element={<EnquiryDirectoryPage queue="new" />} />
            <Route path="/admin/website/enquiries/assigned" element={<EnquiryDirectoryPage queue="assigned" />} />
            <Route path="/admin/website/enquiries/in-progress" element={<EnquiryDirectoryPage queue="in_progress" />} />
            <Route path="/admin/website/enquiries/waiting" element={<EnquiryDirectoryPage queue="waiting_for_response" />} />
            <Route path="/admin/website/enquiries/resolved" element={<EnquiryDirectoryPage queue="resolved" />} />
            <Route path="/admin/website/enquiries/closed" element={<EnquiryDirectoryPage queue="closed" />} />
            <Route path="/admin/website/enquiries/spam" element={<EnquiryDirectoryPage queue="spam" />} />
            <Route path="/admin/website/enquiries/details" element={<EnquiryDetailWorkspacePage mode="detail" />} />
            <Route path="/admin/website/enquiries/assignment" element={<EnquiryDirectoryPage queue="assignment" />} />
            <Route path="/admin/website/enquiries/followups" element={<EnquiryDirectoryPage queue="followups" />} />
            <Route path="/admin/website/enquiries/notes" element={<EnquiryDetailWorkspacePage mode="notes" />} />
            <Route path="/admin/website/enquiries/responses" element={<EnquiryDetailWorkspacePage mode="responses" />} />
            <Route path="/admin/website/enquiries/templates" element={<EnquiryBuilderAndConfigPage mode="templates" />} />
            <Route path="/admin/website/enquiries/form-builder" element={<EnquiryBuilderAndConfigPage mode="form-builder" />} />
            <Route path="/admin/website/enquiries/categories" element={<EnquiryBuilderAndConfigPage mode="categories" />} />
            <Route path="/admin/website/enquiries/sources" element={<EnquiryOverviewAndReportsPage mode="sources" />} />
            <Route path="/admin/website/enquiries/reports" element={<EnquiryOverviewAndReportsPage mode="reports" />} />
            <Route path="/admin/website/enquiries/settings" element={<EnquiryBuilderAndConfigPage mode="settings" />} />
            <Route path="/admin/website/enquiries/activity" element={<EnquiryOverviewAndReportsPage mode="activity" />} />
            <Route path="/admin/website/enquiries/:id" element={<EnquiryDetailWorkspacePage mode="detail" />} />
            <Route path="/admin/website/contact" element={<EnquiryDirectoryPage queue="all" />} />
            <Route path="/admin/website/forms" element={<EnquiryBuilderAndConfigPage mode="form-builder" />} />
            <Route path="/admin/website/footer" element={<FooterEditorPage />} />
            <Route path="/admin/website/appearance" element={<GlobalAppearanceEditorPage />} />
            <Route path="/admin/website/analytics" element={<AnalyticsOverviewAndRealtimePage mode="overview" />} />
            <Route path="/admin/website/analytics/overview" element={<AnalyticsOverviewAndRealtimePage mode="overview" />} />
            <Route path="/admin/website/analytics/realtime" element={<AnalyticsOverviewAndRealtimePage mode="realtime" />} />
            <Route path="/admin/website/analytics/visitors" element={<AnalyticsOverviewAndRealtimePage mode="visitors" />} />
            <Route path="/admin/website/analytics/unique-visitors" element={<AnalyticsOverviewAndRealtimePage mode="unique-visitors" />} />
            <Route path="/admin/website/analytics/page-views" element={<AnalyticsOverviewAndRealtimePage mode="page-views" />} />
            <Route path="/admin/website/analytics/page-performance" element={<AnalyticsPagesAndSectionsPage mode="page-performance" />} />
            <Route path="/admin/website/analytics/homepage" element={<AnalyticsPagesAndSectionsPage mode="homepage" />} />
            <Route path="/admin/website/analytics/individual-page" element={<AnalyticsPagesAndSectionsPage mode="individual-page" />} />
            <Route path="/admin/website/analytics/section-engagement" element={<AnalyticsPagesAndSectionsPage mode="section-engagement" />} />
            <Route path="/admin/website/analytics/navigation" element={<AnalyticsPagesAndSectionsPage mode="navigation" />} />
            <Route path="/admin/website/analytics/news-circulars" element={<AnalyticsContentAndConversionsPage mode="news-circulars" />} />
            <Route path="/admin/website/analytics/events" element={<AnalyticsContentAndConversionsPage mode="events" />} />
            <Route path="/admin/website/analytics/gallery" element={<AnalyticsContentAndConversionsPage mode="gallery" />} />
            <Route path="/admin/website/analytics/downloads" element={<AnalyticsContentAndConversionsPage mode="downloads" />} />
            <Route path="/admin/website/analytics/admission-conversion" element={<AnalyticsContentAndConversionsPage mode="admission-conversion" />} />
            <Route path="/admin/website/analytics/contact-enquiry" element={<AnalyticsContentAndConversionsPage mode="contact-enquiry" />} />
            <Route path="/admin/website/analytics/form-conversion" element={<AnalyticsContentAndConversionsPage mode="form-conversion" />} />
            <Route path="/admin/website/analytics/traffic-sources" element={<AnalyticsAcquisitionTechPerformancePage mode="traffic-sources" />} />
            <Route path="/admin/website/analytics/devices" element={<AnalyticsAcquisitionTechPerformancePage mode="devices" />} />
            <Route path="/admin/website/analytics/geography" element={<AnalyticsAcquisitionTechPerformancePage mode="geography" />} />
            <Route path="/admin/website/analytics/search-landing" element={<AnalyticsAcquisitionTechPerformancePage mode="search-landing" />} />
            <Route path="/admin/website/analytics/journey" element={<AnalyticsAcquisitionTechPerformancePage mode="journey" />} />
            <Route path="/admin/website/analytics/exit-pages" element={<AnalyticsAcquisitionTechPerformancePage mode="exit-pages" />} />
            <Route path="/admin/website/analytics/returning" element={<AnalyticsAcquisitionTechPerformancePage mode="returning" />} />
            <Route path="/admin/website/analytics/web-vitals" element={<AnalyticsAcquisitionTechPerformancePage mode="web-vitals" />} />
            <Route path="/admin/website/analytics/seo-performance" element={<AnalyticsAcquisitionTechPerformancePage mode="seo-performance" />} />
            <Route path="/admin/website/analytics/campaigns" element={<AnalyticsCampaignsReportsPrivacyPage mode="campaigns" />} />
            <Route path="/admin/website/analytics/custom-reports" element={<AnalyticsCampaignsReportsPrivacyPage mode="custom-reports" />} />
            <Route path="/admin/website/analytics/scheduled-reports" element={<AnalyticsCampaignsReportsPrivacyPage mode="scheduled-reports" />} />
            <Route path="/admin/website/analytics/privacy" element={<AnalyticsCampaignsReportsPrivacyPage mode="privacy" />} />
            <Route path="/admin/website/analytics/audit" element={<AnalyticsCampaignsReportsPrivacyPage mode="audit" />} />
            <Route path="/admin/website/settings" element={<CmsNavSeoEnquiriesWorkspace mode="settings" />} />
            <Route path="/dashboard/chairman/website" element={<CmsOverviewPagesBuilderWorkspace mode="dashboard" />} />
            <Route path="/dashboard/chairman/website/homepage" element={<HomepageOverviewPage />} />
            <Route path="/dashboard/chairman/website/college-info" element={<ChairmanWebsiteControlPage mode="college-info" />} />
            <Route path="/dashboard/chairman/website/branches" element={<CmsMediaGalleryBranchesWorkspace mode="branches" />} />
            <Route path="/dashboard/chairman/website/media-library" element={<MediaOverviewPage mode="overview" />} />
            <Route path="/dashboard/chairman/website/footer" element={<FooterEditorPage />} />
            <Route path="/dashboard/chairman/website/reviews" element={<ChairmanWebsiteControlPage mode="reviews" />} />
            <Route path="/dashboard/chairman/website/contact" element={<CmsNavSeoEnquiriesWorkspace mode="contact" />} />

            {/* 15. Website Design & Customization */}
            <Route path="/dashboard/chairman/design/theme" element={<GlobalAppearanceEditorPage />} />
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

            {/* 0. Prompt 26 Complete College Administration Control Center (Executive & Cross-Role Hubs) */}
            <Route path="/admin/control-center" element={<ControlCenterOverviewPage forcedKey="chairman" />} />
            <Route path="/admin/control-center/chairman" element={<ControlCenterOverviewPage forcedKey="chairman" />} />
            <Route path="/admin/control-center/principal" element={<ControlCenterOverviewPage forcedKey="principal" />} />
            <Route path="/admin/control-center/finance" element={<ControlCenterOverviewPage forcedKey="accountant" />} />
            <Route path="/admin/control-center/academics" element={<ControlCenterOverviewPage forcedKey="academic_coordinator" />} />
            <Route path="/admin/control-center/departments" element={<ControlCenterOverviewPage forcedKey="department_head" />} />
            <Route path="/admin/control-center/hr" element={<ControlCenterOverviewPage forcedKey="hr_admin" />} />
            <Route path="/admin/control-center/admissions" element={<ControlCenterOverviewPage forcedKey="admission_staff" />} />
            <Route path="/admin/control-center/library" element={<ControlCenterOverviewPage forcedKey="librarian" />} />
            <Route path="/admin/control-center/transport" element={<ControlCenterOverviewPage forcedKey="transport_admin" />} />
            <Route path="/admin/control-center/inventory" element={<ControlCenterOverviewPage forcedKey="inventory_admin" />} />
            <Route path="/admin/control-center/approvals" element={<ControlCenterApprovalsAlertsPage mode="approvals" />} />
            <Route path="/admin/control-center/alerts" element={<ControlCenterApprovalsAlertsPage mode="alerts" />} />
            <Route path="/admin/control-center/analytics" element={<ControlCenterAnalyticsReportsPage mode="analytics" />} />
            <Route path="/admin/control-center/reports" element={<ControlCenterAnalyticsReportsPage mode="reports" />} />
            <Route path="/admin/control-center/audit" element={<ControlCenterAnalyticsReportsPage mode="audit" />} />
            <Route path="/admin/control-center/system-health" element={<ControlCenterAnalyticsReportsPage mode="health" />} />
            <Route path="/admin/control-center/settings" element={<ChairmanGovernanceCentre mode="system" />} />

            {/* 0B. Prompt 27 Complete Enterprise System Administration & Settings (27 Dedicated Routes) */}
            <Route path="/admin/system" element={<SystemAdminOverviewPage mode="overview" />} />
            <Route path="/admin/system/overview" element={<SystemAdminOverviewPage mode="overview" />} />
            <Route path="/admin/system/institution" element={<SystemAdminInstitutionBrandingPage mode="institution" />} />
            <Route path="/admin/system/general" element={<SystemAdminInstitutionBrandingPage mode="general" />} />
            <Route path="/admin/system/academic-config" element={<SystemAdminOverviewPage mode="academic-config" />} />
            <Route path="/admin/system/users" element={<SystemAdminUsersAccessPage mode="users" />} />
            <Route path="/admin/system/roles-permissions" element={<SystemAdminUsersAccessPage mode="roles-permissions" />} />
            <Route path="/admin/system/role-assignments" element={<SystemAdminUsersAccessPage mode="role-assignments" />} />
            <Route path="/admin/system/organization" element={<SystemAdminOverviewPage mode="organization" />} />
            <Route path="/admin/system/security" element={<SystemAdminUsersAccessPage mode="security" />} />
            <Route path="/admin/system/sessions" element={<SystemAdminUsersAccessPage mode="sessions" />} />
            <Route path="/admin/system/invitations" element={<SystemAdminUsersAccessPage mode="invitations" />} />
            <Route path="/admin/system/preferences" element={<SystemAdminInstitutionBrandingPage mode="preferences" />} />
            <Route path="/admin/system/numbering" element={<SystemAdminInfraGovernancePage mode="numbering" />} />
            <Route path="/admin/system/integrations" element={<SystemAdminInfraGovernancePage mode="integrations" />} />
            <Route path="/admin/system/email-sms" element={<SystemAdminInfraGovernancePage mode="email-sms" />} />
            <Route path="/admin/system/payment-gateway" element={<SystemAdminInfraGovernancePage mode="payment-gateway" />} />
            <Route path="/admin/system/storage" element={<SystemAdminInfraGovernancePage mode="storage" />} />
            <Route path="/admin/system/biometric" element={<SystemAdminInfraGovernancePage mode="biometric" />} />
            <Route path="/admin/system/branding" element={<SystemAdminInstitutionBrandingPage mode="branding" />} />
            <Route path="/admin/system/features" element={<SystemAdminInfraGovernancePage mode="features" />} />
            <Route path="/admin/system/notifications" element={<SystemAdminInstitutionBrandingPage mode="notifications" />} />
            <Route path="/admin/system/data-governance" element={<SystemAdminInfraGovernancePage mode="data-governance" />} />
            <Route path="/admin/system/backup-recovery" element={<SystemAdminOverviewPage mode="backup-recovery" />} />
            <Route path="/admin/system/audit-logs" element={<SystemAdminOverviewPage mode="audit-logs" />} />
            <Route path="/admin/system/system-health" element={<SystemAdminOverviewPage mode="system-health" />} />
            <Route path="/admin/system/configuration-history" element={<SystemAdminOverviewPage mode="configuration-history" />} />
            <Route path="/admin/system/advanced" element={<SystemAdminOverviewPage mode="advanced" />} />

            {/* 0C. Prompt 28 Complete Notification Center, Rules, Reminders, Jobs & Workflow Automation (30 Dedicated Routes) */}
            <Route path="/admin/notifications" element={<NotificationOverviewCenterPage mode="overview" />} />
            <Route path="/admin/notifications/overview" element={<NotificationOverviewCenterPage mode="overview" />} />
            <Route path="/admin/notifications/center" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/admin/notifications/all" element={<NotificationOverviewCenterPage mode="all" />} />
            <Route path="/admin/notifications/unread" element={<NotificationOverviewCenterPage mode="unread" />} />
            <Route path="/admin/notifications/read" element={<NotificationOverviewCenterPage mode="read" />} />
            <Route path="/admin/notifications/scheduled" element={<NotificationOverviewCenterPage mode="scheduled" />} />
            <Route path="/admin/notifications/failed" element={<NotificationOverviewCenterPage mode="failed" />} />
            <Route path="/admin/notifications/templates" element={<NotificationComposerTemplatesPage mode="templates" />} />
            <Route path="/admin/notifications/categories" element={<NotificationComposerTemplatesPage mode="categories" />} />
            <Route path="/admin/notifications/create" element={<NotificationComposerTemplatesPage mode="create" />} />
            <Route path="/admin/notifications/bulk" element={<NotificationComposerTemplatesPage mode="bulk" />} />
            <Route path="/admin/notifications/announcements" element={<NotificationComposerTemplatesPage mode="announcements" />} />
            <Route path="/admin/notifications/email" element={<NotificationOverviewCenterPage mode="email" />} />
            <Route path="/admin/notifications/sms" element={<NotificationOverviewCenterPage mode="sms" />} />
            <Route path="/admin/notifications/in-app" element={<NotificationOverviewCenterPage mode="in-app" />} />
            <Route path="/admin/notifications/push" element={<NotificationOverviewCenterPage mode="push" />} />
            <Route path="/admin/notifications/rules" element={<NotificationRulesRemindersPage mode="rules" />} />
            <Route path="/admin/notifications/alerts" element={<NotificationRulesRemindersPage mode="alerts" />} />
            <Route path="/admin/notifications/reminders" element={<NotificationRulesRemindersPage mode="reminders" />} />
            <Route path="/admin/notifications/jobs" element={<NotificationJobsAutomationPage mode="jobs" />} />
            <Route path="/admin/notifications/job-history" element={<NotificationJobsAutomationPage mode="job-history" />} />
            <Route path="/admin/notifications/failed-jobs" element={<NotificationJobsAutomationPage mode="failed-jobs" />} />
            <Route path="/admin/notifications/workflows" element={<NotificationJobsAutomationPage mode="workflows" />} />
            <Route path="/admin/notifications/builder" element={<NotificationJobsAutomationPage mode="builder" />} />
            <Route path="/admin/notifications/approvals" element={<NotificationOverviewCenterPage mode="approvals" />} />
            <Route path="/admin/notifications/reports" element={<NotificationRulesRemindersPage mode="reports" />} />
            <Route path="/admin/notifications/recipients" element={<NotificationRulesRemindersPage mode="recipients" />} />
            <Route path="/admin/notifications/preferences" element={<NotificationRulesRemindersPage mode="preferences" />} />
            <Route path="/admin/notifications/settings" element={<NotificationRulesRemindersPage mode="settings" />} />
            <Route path="/admin/notifications/audit" element={<NotificationOverviewCenterPage mode="audit" />} />

            {/* 0D. Prompt 29 Complete Security, Data Protection, Audit, Backup Verification & DR (36 Dedicated Routes) */}
            <Route path="/admin/security" element={<SecurityOverviewPoliciesPage mode="overview" />} />
            <Route path="/admin/security/overview" element={<SecurityOverviewPoliciesPage mode="overview" />} />
            <Route path="/admin/security/dashboard" element={<SecurityOverviewPoliciesPage mode="dashboard" />} />
            <Route path="/admin/security/policies" element={<SecurityOverviewPoliciesPage mode="policies" />} />
            <Route path="/admin/security/rbac-audit" element={<SecurityOverviewPoliciesPage mode="rbac-audit" />} />
            <Route path="/admin/security/users" element={<SecurityOverviewPoliciesPage mode="users" />} />
            <Route path="/admin/security/authentication" element={<SecurityOverviewPoliciesPage mode="authentication" />} />
            <Route path="/admin/security/password-policies" element={<SecurityOverviewPoliciesPage mode="password-policies" />} />
            <Route path="/admin/security/mfa" element={<SecurityOverviewPoliciesPage mode="mfa" />} />
            <Route path="/admin/security/login-activity" element={<SecuritySessionsAccessAuditPage mode="login-activity" />} />
            <Route path="/admin/security/failed-logins" element={<SecuritySessionsAccessAuditPage mode="failed-logins" />} />
            <Route path="/admin/security/sessions" element={<SecuritySessionsAccessAuditPage mode="sessions" />} />
            <Route path="/admin/security/devices" element={<SecuritySessionsAccessAuditPage mode="devices" />} />
            <Route path="/admin/security/suspicious-activity" element={<SecuritySessionsAccessAuditPage mode="suspicious-activity" />} />
            <Route path="/admin/security/api-security" element={<SecuritySessionsAccessAuditPage mode="api-security" />} />
            <Route path="/admin/security/database-security" element={<SecuritySessionsAccessAuditPage mode="database-security" />} />
            <Route path="/admin/security/data-access" element={<SecuritySessionsAccessAuditPage mode="data-access" />} />
            <Route path="/admin/security/data-protection" element={<SecuritySessionsAccessAuditPage mode="data-protection" />} />
            <Route path="/admin/security/file-security" element={<SecuritySessionsAccessAuditPage mode="file-security" />} />
            <Route path="/admin/security/encryption" element={<SecuritySessionsAccessAuditPage mode="encryption" />} />
            <Route path="/admin/security/retention" element={<SecuritySessionsAccessAuditPage mode="retention" />} />
            <Route path="/admin/security/exports" element={<SecuritySessionsAccessAuditPage mode="exports" />} />
            <Route path="/admin/security/privacy" element={<SecuritySessionsAccessAuditPage mode="privacy" />} />
            <Route path="/admin/security/audit-logs" element={<SecuritySessionsAccessAuditPage mode="audit-logs" />} />
            <Route path="/admin/security/incidents" element={<SecurityIncidentsVulnsPage mode="incidents" />} />
            <Route path="/admin/security/incident-response" element={<SecurityIncidentsVulnsPage mode="incident-response" />} />
            <Route path="/admin/security/vulnerabilities" element={<SecurityIncidentsVulnsPage mode="vulnerabilities" />} />
            <Route path="/admin/security/dependencies" element={<SecurityIncidentsVulnsPage mode="dependencies" />} />
            <Route path="/admin/security/backups" element={<SecurityBackupRecoveryReportsPage mode="backups" />} />
            <Route path="/admin/security/backup-verification" element={<SecurityBackupRecoveryReportsPage mode="backup-verification" />} />
            <Route path="/admin/security/restore-testing" element={<SecurityBackupRecoveryReportsPage mode="restore-testing" />} />
            <Route path="/admin/security/disaster-recovery" element={<SecurityBackupRecoveryReportsPage mode="disaster-recovery" />} />
            <Route path="/admin/security/recovery-history" element={<SecurityBackupRecoveryReportsPage mode="recovery-history" />} />
            <Route path="/admin/security/reports" element={<SecurityBackupRecoveryReportsPage mode="reports" />} />
            <Route path="/admin/security/compliance" element={<SecurityOverviewPoliciesPage mode="compliance" />} />
            <Route path="/admin/security/settings" element={<SecurityOverviewPoliciesPage mode="settings" />} />
            <Route path="/admin/security/config-history" element={<SecurityOverviewPoliciesPage mode="config-history" />} />

            {/* Super Admin fallback */}
            <Route path="/dashboard/super-admin" element={<ChairmanExecutiveDashboard mode="overview" />} />
            <Route path="/dashboard/chairman/*" element={<SuperAdminDashboard />} />
            <Route path="/dashboard/super-admin/*" element={<SuperAdminDashboard />} />
          </Route>

          {/* Principal Operational Command Center */}
          <Route element={<DashboardLayout role="principal" />}>
            <Route path="/dashboard" element={<PrincipalDashboard />} />
            <Route path="/dashboard/principal" element={<PrincipalDashboard />} />
            <Route path="/dashboard/principal/control-center" element={<ControlCenterOverviewPage forcedKey="principal" />} />
            <Route path="/dashboard/principal/approvals" element={<ControlCenterApprovalsAlertsPage mode="approvals" />} />
            <Route path="/dashboard/principal/alerts" element={<ControlCenterApprovalsAlertsPage mode="alerts" />} />
            <Route path="/dashboard/principal/reports" element={<ControlCenterAnalyticsReportsPage mode="reports" />} />
            <Route path="/dashboard/principal/attendance" element={<AttendanceDashboardStudentsPage mode="overview" />} />
            <Route path="/dashboard/principal/leaves" element={<LeaveRequestsApprovalsPage mode="approvals" />} />
            <Route path="/dashboard/principal/classroom" element={<ClassroomDashboardClassesPage mode="overview" />} />
            <Route path="/dashboard/principal/events" element={<EventsDashboardPlannerPage mode="overview" />} />
            <Route path="/dashboard/principal/library" element={<LibOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/principal/transport" element={<TransOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/principal/hostel" element={<HostelOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/principal/inventory" element={<InvOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/principal/hr" element={<HrOverviewSettingsReportsPage mode="overview" />} />
            <Route path="/dashboard/principal/marks" element={<ExamResultsAnalyticsGovPage mode="calculation" />} />
            <Route path="/dashboard/principal/fees" element={<FeeAgreementsInstallmentsPage mode="agreements" />} />
            <Route path="/dashboard/principal/fees/agreements" element={<FeeAgreementsInstallmentsPage mode="agreements" />} />
            <Route path="/dashboard/principal/fees/structures" element={<FeeOverviewStructuresPage mode="structures" />} />
            <Route path="/dashboard/principal/branches" element={<AcademicManagementPage defaultTab="explorer" />} />
            <Route path="/dashboard/principal/faculty" element={<SuperAdminDashboard defaultTab="registrations" />} />
            <Route path="/dashboard/principal/students" element={<StudentManagementPage defaultTab="directory" />} />
            <Route path="/dashboard/principal/admissions" element={<SuperAdminDashboard defaultTab="admissions" />} />
            <Route path="/dashboard/principal/complaints" element={<CommComplaintsFeedbackPage mode="complaints" />} />
            <Route path="/dashboard/principal/communication" element={<CommOverviewMessagingPage mode="messaging" />} />
            <Route path="/dashboard/principal/announcements" element={<CommCircularsNoticesPage mode="announcements" />} />
            <Route path="/dashboard/principal/reviews" element={<SuperAdminDashboard defaultTab="reviews" />} />
            <Route path="/dashboard/principal/settings" element={<SuperAdminDashboard defaultTab="settings" />} />
            <Route path="/dashboard/principal/timetables" element={<TimetableDashboardGridPage mode="overview" />} />
            <Route path="/dashboard/principal/documents" element={<AcademicDocumentsPage />} />
            <Route path="/dashboard/principal/expenses" element={<ExpenseRequestsApprovalsPage mode="create" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/principal/*" element={<SuperAdminDashboard />} />
          </Route>

          {/* Student Portal (Complete 58-Module Digital Campus + Clean Aliases) */}
          <Route element={<DashboardLayout role="student" />}>
            <Route path="/dashboard/student" element={<StudentDashboard />} />
            <Route path="/student/dashboard" element={<StudentDashboard />} />
            <Route path="/dashboard/student/profile" element={<PortalProfileSettingsPage portalMode="student" initialSection="profile" />} />
            <Route path="/student/profile" element={<PortalProfileSettingsPage portalMode="student" initialSection="profile" />} />
            <Route path="/dashboard/student/academics" element={<PortalAcademicOverviewPage roleMode="student" initialTab="academics" />} />
            <Route path="/student/academics" element={<PortalAcademicOverviewPage roleMode="student" initialTab="academics" />} />
            <Route path="/dashboard/student/subjects" element={<PortalAcademicOverviewPage roleMode="student" initialTab="subjects" />} />
            <Route path="/dashboard/student/performance" element={<PortalAcademicOverviewPage roleMode="student" initialTab="progress" />} />
            <Route path="/dashboard/student/subject-progress" element={<PortalAcademicOverviewPage roleMode="student" initialTab="progress" />} />
            <Route path="/dashboard/student/calendar" element={<PortalAcademicOverviewPage roleMode="student" initialTab="calendar" />} />
            <Route path="/dashboard/student/documents" element={<PortalProfileSettingsPage portalMode="student" initialSection="documents" />} />
            <Route path="/student/documents" element={<PortalProfileSettingsPage portalMode="student" initialSection="documents" />} />
            <Route path="/dashboard/student/notifications" element={<PortalNotificationCenterPage roleMode="student" />} />
            <Route path="/dashboard/student/settings" element={<PortalProfileSettingsPage portalMode="student" initialSection="settings" />} />
            <Route path="/dashboard/student/change-password" element={<PortalProfileSettingsPage portalMode="student" initialSection="settings" />} />
            <Route path="/dashboard/student/login-history" element={<PortalProfileSettingsPage portalMode="student" initialSection="login-history" />} />
            <Route path="/dashboard/student/logout" element={<PortalProfileSettingsPage portalMode="student" initialSection="logout" />} />
            <Route path="/dashboard/student/attendance" element={<PortalAttendanceViewer roleMode="student" />} />
            <Route path="/student/attendance" element={<PortalAttendanceViewer roleMode="student" />} />
            <Route path="/dashboard/student/attendance-calendar" element={<PortalAttendanceViewer roleMode="student" />} />
            <Route path="/dashboard/student/attendance-percentage" element={<PortalAttendanceViewer roleMode="student" />} />
            <Route path="/dashboard/student/leaves" element={<PortalLeaveWorkspace roleMode="student" />} />
            <Route path="/student/leave" element={<PortalLeaveWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/permissions" element={<PortalLeaveWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/on-duty" element={<PortalLeaveWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/leave-history" element={<PortalLeaveWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/marks" element={<PortalResultsViewer roleMode="student" defaultSection="results" />} />
            <Route path="/dashboard/student/report-cards" element={<PortalResultsViewer roleMode="student" defaultSection="results" />} />
            <Route path="/dashboard/student/exams" element={<PortalResultsViewer roleMode="student" defaultSection="exams" />} />
            <Route path="/student/examinations" element={<PortalResultsViewer roleMode="student" defaultSection="exams" />} />
            <Route path="/dashboard/student/fees" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/student/fees" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/fee-agreement" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/installments" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/pay-fees" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/payments" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/student/payments" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/receipts" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/outstanding-fees" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/scholarships" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/dashboard/student/refunds" element={<PortalFeePaymentViewer roleMode="student" />} />
            <Route path="/student/learning-portal" element={<StudentLearningPortal defaultTab="timetable" />} />
            <Route path="/dashboard/student/timetable" element={<PortalTimetableViewer roleMode="student" />} />
            <Route path="/student/timetable" element={<PortalTimetableViewer roleMode="student" />} />
            <Route path="/dashboard/student/today-classes" element={<PortalTimetableViewer roleMode="student" />} />
            <Route path="/dashboard/student/classroom" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/homework" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/student/homework" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/assignments" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/student/assignments" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/submit-assignment" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/assignment-history" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/answersheets" element={<StudentLearningPortal defaultTab="answersheets" />} />
            <Route path="/student/answer-sheets" element={<StudentLearningPortal defaultTab="answersheets" />} />
            <Route path="/dashboard/student/questionpapers" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/materials" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/videos" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/practicals" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/projects" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/doubts" element={<PortalDigitalClassroom roleMode="student" />} />
            <Route path="/dashboard/student/feedback" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="complaints" />} />
            <Route path="/dashboard/student/library" element={<PortalLibraryWorkspace role="student" />} />
            <Route path="/student/library" element={<PortalLibraryWorkspace role="student" />} />
            <Route path="/dashboard/student/issued-books" element={<PortalLibraryWorkspace role="student" />} />
            <Route path="/dashboard/student/book-reservations" element={<PortalLibraryWorkspace role="student" />} />
            <Route path="/dashboard/student/library-fines" element={<PortalLibraryWorkspace role="student" />} />
            <Route path="/dashboard/student/transport" element={<PortalTransportWorkspace role="student" />} />
            <Route path="/dashboard/student/hostel" element={<PortalHostelWorkspace role="student" />} />
            <Route path="/dashboard/student/inventory" element={<PortalInventoryWorkspace role="student" />} />
            <Route path="/dashboard/student/communication" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="messages" />} />
            <Route path="/student/communication" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="messages" />} />
            <Route path="/dashboard/student/appointments" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="meetings" />} />
            <Route path="/dashboard/student/events" element={<PortalEventsWorkspace roleMode="student" />} />
            <Route path="/student/events" element={<PortalEventsWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/event-registration" element={<PortalEventsWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/certificates" element={<PortalEventsWorkspace roleMode="student" />} />
            <Route path="/dashboard/student/announcements" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="notices" />} />
            <Route path="/dashboard/student/circulars" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="notices" />} />
            <Route path="/dashboard/student/complaints" element={<PortalCommunicationWorkspace roleMode="student" defaultTab="complaints" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/student/*" element={<StudentDashboard />} />
          </Route>

          {/* Faculty Portal (Teaching Hub) */}
          <Route element={<DashboardLayout role="faculty" />}>
            <Route path="/dashboard/faculty" element={<FacultyDashboard />} />
            <Route path="/dashboard/faculty/profile" element={<PortalProfileSettingsPage portalMode="faculty" initialSection="profile" />} />
            <Route path="/dashboard/faculty/attendance" element={<AttendanceMarkingWorkspacesPage mode="period-wise" />} />
            <Route path="/dashboard/faculty/leaves" element={<PortalLeaveWorkspace roleMode="faculty" />} />
            <Route path="/dashboard/faculty/marks" element={<ExamMarksEntryWorkflowPage mode="marks-entry" />} />
            <Route path="/dashboard/faculty/exams" element={<ExamDashboardPlanningPage mode="exam-timetable" />} />
            <Route path="/dashboard/faculty/timetable" element={<PortalTimetableViewer roleMode="faculty" />} />
            <Route path="/faculty/timetable" element={<PortalTimetableViewer roleMode="faculty" />} />
            <Route path="/dashboard/faculty/homework" element={<ClassroomWorkAssignmentsPage mode="homework" />} />
            <Route path="/faculty/homework" element={<ClassroomWorkAssignmentsPage mode="homework" />} />
            <Route path="/dashboard/faculty/performance" element={<PortalExtrasPage mode="faculty-performance" />} />
            <Route path="/dashboard/faculty/communication" element={<PortalCommunicationWorkspace roleMode="faculty" defaultTab="messages" />} />
            <Route path="/dashboard/faculty/events" element={<PortalEventsWorkspace roleMode="faculty" />} />
            <Route path="/dashboard/faculty/announcements" element={<CommCircularsNoticesPage mode="class-announcements" />} />
            <Route path="/dashboard/faculty/materials" element={<ClassroomMaterialsMediaPage mode="materials" />} />
            <Route path="/faculty/documents" element={<AcademicDocumentsPage defaultTab="answer-sheets" />} />
            <Route path="/dashboard/faculty/library" element={<PortalLibraryWorkspace role="faculty" />} />
            <Route path="/faculty/library" element={<PortalLibraryWorkspace role="faculty" />} />
            <Route path="/dashboard/faculty/transport" element={<PortalTransportWorkspace role="faculty" />} />
            <Route path="/dashboard/faculty/inventory" element={<PortalInventoryWorkspace role="faculty" />} />
            <Route path="/dashboard/faculty/hr" element={<PortalHrWorkspace role="faculty" />} />
            <Route path="/dashboard/faculty/expenses" element={<ExpenseRequestsApprovalsPage mode="reimbursements" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/faculty/*" element={<FacultyDashboard />} />
          </Route>

          {/* Parent Portal (Complete 51-Module Family Portal + Verified Child Routes) */}
          <Route element={<DashboardLayout role="parent" />}>
            <Route path="/dashboard/parent" element={<ParentDashboard />} />
            <Route path="/parent/dashboard" element={<ParentDashboard />} />
            <Route path="/dashboard/parent/children" element={<PortalChildrenOverviewPage />} />
            <Route path="/parent/children" element={<PortalChildrenOverviewPage />} />
            <Route path="/parent/children/:studentId" element={<PortalChildrenOverviewPage />} />
            <Route path="/dashboard/parent/notifications" element={<PortalNotificationCenterPage roleMode="parent" />} />
            <Route path="/parent/notifications" element={<PortalNotificationCenterPage roleMode="parent" />} />
            <Route path="/dashboard/parent/profile" element={<PortalProfileSettingsPage portalMode="parent" initialSection="profile" />} />
            <Route path="/parent/profile" element={<PortalProfileSettingsPage portalMode="parent" initialSection="profile" />} />
            <Route path="/dashboard/parent/parent-profile" element={<PortalProfileSettingsPage portalMode="parent" initialSection="profile" />} />
            <Route path="/dashboard/parent/documents" element={<PortalProfileSettingsPage portalMode="parent" initialSection="documents" />} />
            <Route path="/dashboard/parent/settings" element={<PortalProfileSettingsPage portalMode="parent" initialSection="settings" />} />
            <Route path="/dashboard/parent/change-password" element={<PortalProfileSettingsPage portalMode="parent" initialSection="settings" />} />
            <Route path="/dashboard/parent/login-history" element={<PortalProfileSettingsPage portalMode="parent" initialSection="login-history" />} />
            <Route path="/dashboard/parent/logout" element={<PortalProfileSettingsPage portalMode="parent" initialSection="logout" />} />
            <Route path="/dashboard/parent/academics" element={<PortalAcademicOverviewPage roleMode="parent" initialTab="academics" />} />
            <Route path="/parent/academics" element={<PortalAcademicOverviewPage roleMode="parent" initialTab="academics" />} />
            <Route path="/dashboard/parent/performance" element={<PortalAcademicOverviewPage roleMode="parent" initialTab="progress" />} />
            <Route path="/dashboard/parent/subject-progress" element={<PortalAcademicOverviewPage roleMode="parent" initialTab="progress" />} />
            <Route path="/dashboard/parent/calendar" element={<PortalAcademicOverviewPage roleMode="parent" initialTab="calendar" />} />
            <Route path="/dashboard/parent/attendance" element={<PortalAttendanceViewer roleMode="parent" />} />
            <Route path="/parent/attendance" element={<PortalAttendanceViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/attendance-calendar" element={<PortalAttendanceViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/attendance-alerts" element={<PortalAttendanceViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/leaves" element={<PortalLeaveWorkspace roleMode="parent" />} />
            <Route path="/parent/leave" element={<PortalLeaveWorkspace roleMode="parent" />} />
            <Route path="/dashboard/parent/permissions" element={<PortalLeaveWorkspace roleMode="parent" />} />
            <Route path="/dashboard/parent/leave-history" element={<PortalLeaveWorkspace roleMode="parent" />} />
            <Route path="/dashboard/parent/learning" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/pending-assignments" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/submitted-assignments" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/assignment-evaluation" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/materials" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/feedback" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/learning-progress" element={<PortalDigitalClassroom roleMode="parent" />} />
            <Route path="/dashboard/parent/marks" element={<PortalResultsViewer roleMode="parent" defaultSection="results" />} />
            <Route path="/dashboard/parent/report-cards" element={<PortalResultsViewer roleMode="parent" defaultSection="results" />} />
            <Route path="/dashboard/parent/exams" element={<PortalResultsViewer roleMode="parent" defaultSection="exams" />} />
            <Route path="/parent/examinations" element={<PortalResultsViewer roleMode="parent" defaultSection="exams" />} />
            <Route path="/dashboard/parent/timetable" element={<PortalTimetableViewer roleMode="parent" />} />
            <Route path="/parent/timetable" element={<PortalTimetableViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/today-classes" element={<PortalTimetableViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/fees" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/parent/fees" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/fee-agreement" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/installments" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/pay-fees" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/payments" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/parent/payments" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/receipts" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/outstanding-fees" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/scholarships" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/refunds" element={<PortalFeePaymentViewer roleMode="parent" />} />
            <Route path="/dashboard/parent/communication" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="messages" />} />
            <Route path="/parent/communication" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="messages" />} />
            <Route path="/dashboard/parent/appointments" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="meetings" />} />
            <Route path="/parent/appointments" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="meetings" />} />
            <Route path="/dashboard/parent/events" element={<PortalEventsWorkspace roleMode="parent" />} />
            <Route path="/dashboard/parent/library" element={<PortalLibraryWorkspace role="parent" />} />
            <Route path="/dashboard/parent/transport" element={<PortalTransportWorkspace role="parent" />} />
            <Route path="/dashboard/parent/hostel" element={<PortalHostelWorkspace role="parent" />} />
            <Route path="/dashboard/parent/remarks" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="meetings" />} />
            <Route path="/dashboard/parent/circulars" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="notices" />} />
            <Route path="/dashboard/parent/announcements" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="notices" />} />
            <Route path="/dashboard/parent/emergency" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="notices" />} />
            <Route path="/dashboard/parent/complaints" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="complaints" />} />
            <Route path="/dashboard/parent/complaint-tracking" element={<PortalCommunicationWorkspace roleMode="parent" defaultTab="complaints" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/parent/*" element={<ParentDashboard />} />
          </Route>

          {/* Accountant Portal (Treasury & Daily Ledgers) */}
          <Route element={<DashboardLayout role="accountant" />}>
            <Route path="/accountant" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/accountant/dashboard" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/accountant/fees" element={<FeePaymentsCashTreasuryPage mode="outstanding" />} />
            <Route path="/dashboard/accountant" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/dashboard/accountant/control-center" element={<ControlCenterOverviewPage forcedKey="accountant" />} />
            <Route path="/dashboard/accountant/collect" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/dashboard/accountant/register" element={<FeePaymentsCashTreasuryPage mode="cash-register" />} />
            <Route path="/dashboard/accountant/dues" element={<FeePaymentsCashTreasuryPage mode="outstanding" />} />
            <Route path="/dashboard/accountant/verification" element={<FeePaymentsCashTreasuryPage mode="verification" />} />
            <Route path="/dashboard/accountant/receipts" element={<FeePaymentsCashTreasuryPage mode="receipts" />} />
            <Route path="/dashboard/accountant/reconciliation" element={<FeeAdjustmentsGovReportsPage mode="reconciliation" />} />
            <Route path="/dashboard/accountant/reports" element={<FeeAdjustmentsGovReportsPage mode="accountant-reports" />} />
            <Route path="/dashboard/accountant/expenses" element={<ExpenseVendorsProcurementPage mode="processing" />} />
            <Route path="/dashboard/accountant/expenses/cash" element={<ExpenseVendorsProcurementPage mode="cash-expenses" />} />
            <Route path="/dashboard/accountant/library-fines" element={<PortalLibraryWorkspace role="accountant" />} />
            <Route path="/dashboard/accountant/transport-fees" element={<PortalTransportWorkspace role="accountant" />} />
            <Route path="/dashboard/accountant/inventory-invoices" element={<PortalInventoryWorkspace role="accountant" />} />
            <Route path="/dashboard/accountant/hr-payroll" element={<HrDocsAccountsTransfersSalaryPage mode="payroll" />} />
            <Route path="/dashboard/accountant/communication" element={<PortalCommunicationWorkspace roleMode="accountant" defaultTab="messages" />} />
            <Route path="/dashboard/accountant/settings" element={<PortalProfileSettingsPage portalMode="accountant" initialSection="settings" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/accountant/*" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
            <Route path="/accountant/*" element={<FeePaymentsCashTreasuryPage mode="cash-collection" />} />
          </Route>

          <Route element={<DashboardLayout role="librarian" />}>
            <Route path="/dashboard/librarian" element={<LibOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/librarian/control-center" element={<ControlCenterOverviewPage forcedKey="librarian" />} />
            <Route path="/dashboard/librarian/catalogue" element={<LibCatalogTaxonomiesPage mode="catalogue" />} />
            <Route path="/dashboard/librarian/inventory" element={<LibInventoryCopiesPage mode="inventory" />} />
            <Route path="/dashboard/librarian/issue" element={<LibCirculationDeskPage mode="issue" />} />
            <Route path="/dashboard/librarian/membership" element={<LibMembersDigitalAttendancePage mode="membership" />} />
            <Route path="/dashboard/librarian/reservations" element={<LibReservationsOverdueFinesPage mode="reservations" />} />
            <Route path="/dashboard/librarian/fines" element={<LibReservationsOverdueFinesPage mode="fines" />} />
            <Route path="/dashboard/librarian/reading-room" element={<LibMembersDigitalAttendancePage mode="reading-room" />} />
            <Route path="/dashboard/librarian/digital-library" element={<LibMembersDigitalAttendancePage mode="digital-library" />} />
            <Route path="/dashboard/librarian/*" element={<LibOverviewSettingsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="assistant_librarian" />}>
            <Route path="/dashboard/librarian" element={<LibOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/librarian/control-center" element={<ControlCenterOverviewPage forcedKey="librarian" />} />
            <Route path="/dashboard/librarian/*" element={<LibCirculationDeskPage mode="issue" />} />
          </Route>

          <Route element={<DashboardLayout role="transport_admin" />}>
            <Route path="/dashboard/transport-admin" element={<TransOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/transport-admin/vehicles" element={<TransVehiclesDocsPage mode="vehicles" />} />
            <Route path="/dashboard/transport-admin/drivers" element={<TransDriversStaffRoutesPage mode="drivers" />} />
            <Route path="/dashboard/transport-admin/routes" element={<TransDriversStaffRoutesPage mode="routes" />} />
            <Route path="/dashboard/transport-admin/applications" element={<TransAppsCapacityFeesPage mode="applications" />} />
            <Route path="/dashboard/transport-admin/trips" element={<TransTripsMaintFuelComplaintsPage mode="trips" />} />
            <Route path="/dashboard/transport-admin/maintenance" element={<TransTripsMaintFuelComplaintsPage mode="maintenance" />} />
            <Route path="/dashboard/transport-admin/*" element={<TransOverviewSettingsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="driver" />}>
            <Route path="/dashboard/driver" element={<PortalTransportWorkspace role="driver" />} />
            <Route path="/dashboard/driver/*" element={<PortalTransportWorkspace role="driver" />} />
          </Route>

          <Route element={<DashboardLayout role="conductor" />}>
            <Route path="/dashboard/conductor" element={<PortalTransportWorkspace role="conductor" />} />
            <Route path="/dashboard/conductor/*" element={<PortalTransportWorkspace role="conductor" />} />
          </Route>

          <Route element={<DashboardLayout role="hostel_admin" />}>
            <Route path="/dashboard/hostel-admin" element={<HostelOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/hostel-admin/rooms" element={<HostelInfraRoomsBedsPage mode="rooms" />} />
            <Route path="/dashboard/hostel-admin/allocations" element={<HostelAppsAllocTransferVacatePage mode="allocations" />} />
            <Route path="/dashboard/hostel-admin/operations" element={<HostelStaffAttOutpassVisitorPage mode="outpasses" />} />
            <Route path="/dashboard/hostel-admin/mess-safety" element={<HostelMessFeesSafetyPage mode="mess" />} />
            <Route path="/dashboard/hostel-admin/*" element={<HostelOverviewSettingsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="chief_warden" />}>
            <Route path="/dashboard/chief-warden" element={<HostelOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/chief-warden/allocations" element={<HostelAppsAllocTransferVacatePage mode="allocations" />} />
            <Route path="/dashboard/chief-warden/operations" element={<HostelStaffAttOutpassVisitorPage mode="outpasses" />} />
            <Route path="/dashboard/chief-warden/safety" element={<HostelMessFeesSafetyPage mode="safety" />} />
            <Route path="/dashboard/chief-warden/*" element={<HostelOverviewSettingsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="warden" />}>
            <Route path="/dashboard/warden" element={<HostelOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/warden/operations" element={<HostelStaffAttOutpassVisitorPage mode="outpasses" />} />
            <Route path="/dashboard/warden/safety" element={<HostelMessFeesSafetyPage mode="safety" />} />
            <Route path="/dashboard/warden/*" element={<HostelStaffAttOutpassVisitorPage mode="outpasses" />} />
          </Route>

          <Route element={<DashboardLayout role="hostel_security" />}>
            <Route path="/dashboard/hostel-security" element={<HostelStaffAttOutpassVisitorPage mode="visitor-gate" />} />
            <Route path="/dashboard/hostel-security/*" element={<HostelStaffAttOutpassVisitorPage mode="visitor-gate" />} />
          </Route>

          <Route element={<DashboardLayout role="mess_admin" />}>
            <Route path="/dashboard/mess-admin" element={<HostelMessFeesSafetyPage mode="mess" />} />
            <Route path="/dashboard/mess-admin/*" element={<HostelMessFeesSafetyPage mode="mess" />} />
          </Route>

          <Route element={<DashboardLayout role="inventory_admin" />}>
            <Route path="/dashboard/inventory-admin" element={<InvOverviewSettingsPage mode="overview" />} />
            <Route path="/dashboard/inventory-admin/control-center" element={<ControlCenterOverviewPage forcedKey="inventory_admin" />} />
            <Route path="/dashboard/inventory-admin/assets" element={<InvCategoriesLocationsAssetsPage mode="asset-register" />} />
            <Route path="/dashboard/inventory-admin/stock" element={<InvStockMovementsQrPage mode="stock" />} />
            <Route path="/dashboard/inventory-admin/procurement" element={<InvProcurementVendorsInvoicesPage mode="purchase-requests" />} />
            <Route path="/dashboard/inventory-admin/operations" element={<InvMaintOpsSpecializedPage mode="maintenance" />} />
            <Route path="/dashboard/inventory-admin/*" element={<InvOverviewSettingsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="department_head" />}>
            <Route path="/dashboard/department-head" element={<PortalInventoryWorkspace role="department_head" />} />
            <Route path="/dashboard/department-head/control-center" element={<ControlCenterOverviewPage forcedKey="department_head" />} />
            <Route path="/dashboard/department-head/hr" element={<PortalHrWorkspace role="department_head" />} />
            <Route path="/dashboard/department-head/*" element={<PortalInventoryWorkspace role="department_head" />} />
          </Route>

          <Route element={<DashboardLayout role="lab_staff" />}>
            <Route path="/dashboard/lab-staff" element={<PortalInventoryWorkspace role="lab_staff" />} />
            <Route path="/dashboard/lab-staff/*" element={<PortalInventoryWorkspace role="lab_staff" />} />
          </Route>

          <Route element={<DashboardLayout role="hr_admin" />}>
            <Route path="/dashboard/hr-admin" element={<HrOverviewSettingsReportsPage mode="overview" />} />
            <Route path="/dashboard/hr-admin/control-center" element={<ControlCenterOverviewPage forcedKey="hr_admin" />} />
            <Route path="/dashboard/hr-admin/directory" element={<HrDirectoryProfilesOrgPage mode="directory" />} />
            <Route path="/dashboard/hr-admin/recruitment" element={<HrRecruitmentOnboardingContractsPage mode="recruitment" />} />
            <Route path="/dashboard/hr-admin/payroll" element={<HrDocsAccountsTransfersSalaryPage mode="payroll" />} />
            <Route path="/dashboard/hr-admin/compliance" element={<HrAttLeaveWorkPerfExitPage mode="performance" />} />
            <Route path="/dashboard/notifications" element={<NotificationOverviewCenterPage mode="center" />} />
            <Route path="/dashboard/hr-admin/*" element={<HrOverviewSettingsReportsPage mode="overview" />} />
          </Route>

          <Route element={<DashboardLayout role="recruitment_reviewer" />}>
            <Route path="/dashboard/recruitment-reviewer" element={<HrRecruitmentOnboardingContractsPage mode="interviews" />} />
            <Route path="/dashboard/recruitment-reviewer/*" element={<HrRecruitmentOnboardingContractsPage mode="interviews" />} />
          </Route>

          {/* Dedicated Full-Screen Immersive Authentication */}
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />

          {/* Ancillary Authentication Flows */}
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
            <Route path={ROUTES.VERIFY_EMAIL} element={<VerifyEmailPage />} />
            <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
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
