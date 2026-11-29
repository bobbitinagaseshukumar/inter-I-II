import React, { useState } from 'react';
import {
  Layers,
  GraduationCap,
  Users,
  Award,
  Calendar,
  CheckCircle2,
  DollarSign,
  Shield,
  Clock,
  BookOpen,
  ArrowRight,
  Eye,
  Smartphone,
  Monitor,
  Layout,
} from 'lucide-react';
import {
  PublicHeader,
  PublicFooter,
  DashboardSidebar,
  DashboardTopbar,
  Breadcrumbs,
} from '../../components/layout';
import {
  PageContainer,
  PageHeader,
  ContentSection,
  ResponsiveGrid,
  DashboardCard,
  SectionHeader,
  LoadingSection,
  ContentDivider,
  EmptyState,
} from '../../components/common';
import { Button, Select, Badge, Card, Tabs } from '../../components/ui';

export const LayoutPreview = () => {
  const [previewTab, setPreviewTab] = useState('dashboard-shell');
  const [selectedRole, setSelectedRole] = useState('principal');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const roles = [
    { value: 'principal', label: 'Principal (Executive Command)' },
    { value: 'super_admin', label: 'Super Admin (System Governance)' },
    { value: 'admin_staff', label: 'Admin Staff (Operations)' },
    { value: 'faculty', label: 'Faculty / Lecturer (Workspace)' },
    { value: 'student', label: 'Student Portal (Academics & Dues)' },
    { value: 'parent', label: 'Parent Portal (Ward Monitoring)' },
    { value: 'accountant', label: 'Accountant (Fees & Reconciliation)' },
    { value: 'admission_staff', label: 'Admission Desk (Pipeline)' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172B3A] pb-16">
      {/* Top Banner */}
      <div className="bg-[#102A43] text-white border-b border-[#183B56] px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#C49A45] text-white font-bold tracking-wider uppercase text-2xs">
              Stage 02 Part 02
            </span>
            <span className="text-[#DCEAF3] font-medium">
              Global Application Layout & Shell Architecture Showcase
            </span>
          </div>
          <div className="flex items-center gap-4 text-[#8FBAD7]">
            <span>Dual Environment: Public Shell & Multi-Role Dashboard Shell</span>
          </div>
        </div>
      </div>

      <PageContainer>
        <PageHeader
          title="Global Application Layouts & Shells"
          subtitle="Enterprise application shells for both public-facing college visitors and authenticated multi-role dashboards."
          breadcrumbs={[
            { label: 'System Home', href: '/' },
            { label: 'Development', href: '/development' },
            { label: 'Layout Architecture Preview' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant={previewTab === 'dashboard-shell' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={Layout}
                onClick={() => setPreviewTab('dashboard-shell')}
              >
                Dashboard Shell
              </Button>
              <Button
                variant={previewTab === 'public-shell' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={Monitor}
                onClick={() => setPreviewTab('public-shell')}
              >
                Public Shell
              </Button>
              <Button
                variant={previewTab === 'page-primitives' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={Layers}
                onClick={() => setPreviewTab('page-primitives')}
              >
                Page Structure
              </Button>
            </div>
          }
        />

        {/* TAB 1: DASHBOARD APPLICATION SHELL */}
        {previewTab === 'dashboard-shell' && (
          <div className="space-y-6">
            {/* Interactive Controller Bar */}
            <Card variant="standard" padding="sm" className="bg-white">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#627386]">
                    Active Role Preview:
                  </span>
                  <div className="w-64">
                    <Select
                      size="sm"
                      value={selectedRole}
                      options={roles}
                      onChange={(e) => setSelectedRole(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                  >
                    {isSidebarCollapsed ? 'Expand Sidebar (256px)' : 'Collapse Sidebar (80px)'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    leftIcon={Smartphone}
                    onClick={() => setMobileDrawerOpen(true)}
                  >
                    Simulate Mobile Drawer
                  </Button>
                </div>
              </div>
            </Card>

            {/* Embedded Live Dashboard Workspace Preview */}
            <div className="rounded-xl border border-[#E1E7EC] overflow-hidden shadow-md bg-white">
              <div className="flex min-h-[600px] relative">
                {/* Embedded Sidebar */}
                <div
                  className={`transition-all duration-200 flex-shrink-0 ${
                    isSidebarCollapsed ? 'w-20' : 'w-64'
                  }`}
                >
                  <DashboardSidebar
                    role={selectedRole}
                    isCollapsed={isSidebarCollapsed}
                    onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
                    mobileOpen={mobileDrawerOpen}
                    onMobileClose={() => setMobileDrawerOpen(false)}
                    currentUser={{
                      name: selectedRole === 'principal' ? 'Dr. V. Ramanathan' : `${selectedRole.toUpperCase()} User`,
                      email: `${selectedRole}@collegeportal.edu`,
                      role: selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1).replace('_', ' '),
                    }}
                  />
                </div>

                {/* Embedded Topbar & Content Area */}
                <div className="flex-1 flex flex-col min-w-0 bg-[#F7F8FA]">
                  <DashboardTopbar
                    breadcrumbs={[
                      { label: 'Dashboard', path: '/dashboard' },
                      { label: selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1).replace('_', ' ') },
                      { label: 'Overview' },
                    ]}
                    onOpenMobileSidebar={() => setMobileDrawerOpen(true)}
                    currentUser={{
                      name: selectedRole === 'principal' ? 'Dr. V. Ramanathan' : `${selectedRole.toUpperCase()} User`,
                      email: `${selectedRole}@collegeportal.edu`,
                      role: selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1).replace('_', ' '),
                    }}
                  />

                  {/* Sample Viewport Inside Dashboard Layout */}
                  <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                    <div className="flex items-center justify-between pb-4 border-b border-[#E1E7EC]">
                      <div>
                        <h2 className="text-xl font-bold text-[#172B3A]">
                          {selectedRole.toUpperCase()} Central Workspace
                        </h2>
                        <p className="text-xs text-[#627386]">
                          Navigation model and action context mapped to {selectedRole} role privileges.
                        </p>
                      </div>
                      <Badge variant="primary" dot>
                        Role: {selectedRole}
                      </Badge>
                    </div>

                    {/* KPI Metrics Grid */}
                    <ResponsiveGrid cols={3}>
                      <DashboardCard
                        title="Registered Students"
                        value="1,248"
                        icon={GraduationCap}
                        accentColor="#183B56"
                        trend={{ text: '↑ 14% this semester', positive: true }}
                      />
                      <DashboardCard
                        title="Daily Faculty Present"
                        value="98.2%"
                        icon={CheckCircle2}
                        accentColor="#21865B"
                        trend={{ text: '42 / 43 lecturers on duty', positive: true }}
                      />
                      <DashboardCard
                        title="Fee Dues Cleared"
                        value="₹ 48.6 L"
                        icon={DollarSign}
                        accentColor="#C49A45"
                        trend={{ text: '84% fee installment collection', positive: true }}
                      />
                    </ResponsiveGrid>

                    {/* Content Section Demonstration */}
                    <ContentSection
                      title="Academic Stream Allocations"
                      subtitle="Real-time distribution across active Intermediate year 1 & 2 sections"
                      surface="white"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
                        <div className="p-4 rounded-lg bg-[#F0F3F6] border border-[#E1E7EC]">
                          <p className="text-xs font-bold uppercase text-[#183B56]">MPC Stream</p>
                          <p className="text-2xl font-bold text-[#172B3A] mt-1">540</p>
                          <p className="text-2xs text-[#627386] mt-0.5">8 Sections (1st & 2nd Year)</p>
                        </div>
                        <div className="p-4 rounded-lg bg-[#F0F3F6] border border-[#E1E7EC]">
                          <p className="text-xs font-bold uppercase text-[#183B56]">BiPC Stream</p>
                          <p className="text-2xl font-bold text-[#172B3A] mt-1">420</p>
                          <p className="text-2xs text-[#627386] mt-0.5">6 Sections (1st & 2nd Year)</p>
                        </div>
                        <div className="p-4 rounded-lg bg-[#F0F3F6] border border-[#E1E7EC]">
                          <p className="text-xs font-bold uppercase text-[#183B56]">MA Stream</p>
                          <p className="text-2xl font-bold text-[#172B3A] mt-1">288</p>
                          <p className="text-2xs text-[#627386] mt-0.5">4 Sections (1st & 2nd Year)</p>
                        </div>
                      </div>
                    </ContentSection>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PUBLIC WEBSITE SHELL */}
        {previewTab === 'public-shell' && (
          <div className="space-y-8">
            <Card variant="standard" padding="lg">
              <h3 className="text-base font-bold text-[#172B3A] mb-2">
                Public Header & Navigation Preview
              </h3>
              <p className="text-xs text-[#627386] mb-4">
                Full-width responsive header with institutional branding, desktop horizontal menu, admission CTA, and mobile slide-in drawer.
              </p>
              <div className="rounded-lg border border-[#E1E7EC] overflow-hidden shadow-xs">
                <PublicHeader />
              </div>
            </Card>

            <Card variant="standard" padding="lg">
              <h3 className="text-base font-bold text-[#172B3A] mb-2">
                Public Multi-Column Footer Preview
              </h3>
              <p className="text-xs text-[#627386] mb-4">
                Structured institutional footer with accreditation cues, academic streams, student resources, campus contact, and legal links.
              </p>
              <div className="rounded-lg border border-[#E1E7EC] overflow-hidden shadow-xs">
                <PublicFooter />
              </div>
            </Card>
          </div>
        )}

        {/* TAB 3: REUSABLE PAGE STRUCTURE COMPONENTS */}
        {previewTab === 'page-primitives' && (
          <div className="space-y-8">
            {/* Breadcrumbs Preview */}
            <Card variant="standard" padding="md">
              <SectionHeader
                title="1. Breadcrumb Component"
                description="Auto-generated or custom navigation trail for deep administrative views"
              />
              <div className="pt-3">
                <Breadcrumbs
                  items={[
                    { label: 'Academics', path: '/dashboard/principal/branches' },
                    { label: 'MPC Stream', path: '/dashboard/principal/branches/mpc' },
                    { label: 'Section A - 1st Year' },
                  ]}
                />
              </div>
            </Card>

            {/* Responsive Grid Demonstration */}
            <Card variant="standard" padding="md">
              <SectionHeader
                title="2. Responsive Grid System (1, 2, 3, 4 Columns)"
                description="Flexible auto-stacking containers for dashboards and forms"
              />
              <div className="pt-4 space-y-4">
                <h5 className="text-xs font-bold uppercase tracking-wider text-[#627386]">
                  4-Column Metric Grid
                </h5>
                <ResponsiveGrid cols={4}>
                  <DashboardCard title="Classrooms" value="32" icon={BookOpen} />
                  <DashboardCard title="Laboratories" value="12" icon={Shield} />
                  <DashboardCard title="Faculty Count" value="48" icon={Users} />
                  <DashboardCard title="Academic Terms" value="2" icon={Calendar} />
                </ResponsiveGrid>
              </div>
            </Card>

            {/* Empty State & Loading Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card variant="standard" padding="md">
                <SectionHeader
                  title="3. Loading Section"
                  description="Standardized async data loading container"
                />
                <LoadingSection message="Fetching latest examination ledger..." />
              </Card>

              <Card variant="standard" padding="md">
                <SectionHeader
                  title="4. Empty State"
                  description="Clean zero-record placeholder with action"
                />
                <EmptyState
                  title="No Pending Grievances"
                  description="All student complaints have been addressed and resolved by the Principal desk."
                  icon={CheckCircle2}
                />
              </Card>
            </div>
          </div>
        )}
      </PageContainer>
    </div>
  );
};

export default LayoutPreview;
