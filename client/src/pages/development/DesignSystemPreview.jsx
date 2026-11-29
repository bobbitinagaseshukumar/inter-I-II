import React, { useState } from 'react';
import {
  Shield,
  Award,
  BookOpen,
  GraduationCap,
  Calendar,
  Users,
  Search,
  Bell,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  Download,
  Filter,
  Layers,
} from 'lucide-react';
import {
  Button,
  IconButton,
  Input,
  Textarea,
  Select,
  Checkbox,
  Radio,
  Switch,
  Badge,
  Avatar,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Divider,
  Tooltip,
  Modal,
  ConfirmDialog,
  Drawer,
  Dropdown,
  DropdownItem,
  DropdownDivider,
  Tabs,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  Spinner,
  Skeleton,
  Alert,
} from '../../components/ui';
import { PageHeader, PageContainer, SearchBar } from '../../components/common';

export const DesignSystemPreview = () => {
  // Interactive state demos
  const [activeTab, setActiveTab] = useState('components');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switchChecked, setSwitchChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [selectedRadio, setSelectedRadio] = useState('mpc');
  const [currentPage, setCurrentPage] = useState(1);
  const [searchValue, setSearchValue] = useState('');

  // Sample data table
  const sampleStudents = [
    { id: 'ADM-2026-001', name: 'Aarav Sharma', branch: 'MPC', year: '1st Year', status: 'active', gpa: '9.4' },
    { id: 'ADM-2026-002', name: 'Diya Patel', branch: 'BiPC', year: '2nd Year', status: 'active', gpa: '9.8' },
    { id: 'ADM-2026-003', name: 'Rohan Verma', branch: 'MPC', year: '2nd Year', status: 'active', gpa: '8.9' },
    { id: 'ADM-2026-004', name: 'Ananya Reddy', branch: 'MA', year: '1st Year', status: 'pending', gpa: '9.1' },
    { id: 'ADM-2026-005', name: 'Kavya Nair', branch: 'BiPC', year: '1st Year', status: 'inactive', gpa: '7.8' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-16">
      {/* Top Banner */}
      <div className="bg-[#102A43] text-white border-b border-[#183B56] px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#C49A45] text-white font-bold tracking-wider uppercase text-2xs">
              Stage 02
            </span>
            <span className="text-[#DCEAF3] font-medium">
              Internal Design System & UI Component Showcase
            </span>
          </div>
          <div className="flex items-center gap-4 text-[#8FBAD7]">
            <span>Viewport: Responsive (320px – 1920px)</span>
            <span>WCAG 2.1 AA Compliant</span>
          </div>
        </div>
      </div>

      <PageContainer>
        <PageHeader
          title="Educational Design System"
          subtitle="Enterprise-grade visual tokens, accessible interactive controls, and UI primitives engineered for 1st-year & 2nd-year intermediate college management."
          breadcrumbs={[
            { label: 'System Home', href: '/' },
            { label: 'Development', href: '/development' },
            { label: 'Design System Preview' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Layers}
                onClick={() => setDrawerOpen(true)}
              >
                Inspect Tokens
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setModalOpen(true)}
              >
                Open Demo Dialog
              </Button>
            </div>
          }
        />

        {/* Navigation Tabs */}
        <div className="mb-8">
          <Tabs
            variant="line"
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'components', label: 'Component Library', badge: '14' },
              { id: 'colors', label: 'Color Tokens', badge: '12' },
              { id: 'typography', label: 'Typography Scale' },
              { id: 'data-table', label: 'Table & Data Display' },
            ]}
          />
        </div>

        {/* TAB 1: COMPONENT SHOWCASE */}
        {activeTab === 'components' && (
          <div className="space-y-10">
            {/* Section 1: Buttons */}
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>1. Button Hierarchy & States</CardTitle>
                  <CardDescription>
                    Structured variants designed with consistent touch targets, loading states, and focus indicators.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-3">
                    Button Variants
                  </h4>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary">Primary Action</Button>
                    <Button variant="secondary">Secondary Action</Button>
                    <Button variant="outline">Outline Button</Button>
                    <Button variant="subtle">Subtle Action</Button>
                    <Button variant="ghost">Ghost Button</Button>
                    <Button variant="destructive" leftIcon={Trash2}>Destructive</Button>
                    <Button variant="link">Inline Link</Button>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-3">
                    Button Sizes
                  </h4>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button size="xs" variant="secondary">Extra Small (28px)</Button>
                    <Button size="sm" variant="secondary">Small (32px)</Button>
                    <Button size="md" variant="primary">Medium (40px)</Button>
                    <Button size="lg" variant="primary">Large (48px)</Button>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-3">
                    States: Loading, Disabled & Icon Buttons
                  </h4>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" loading>Processing Enrollment</Button>
                    <Button variant="secondary" disabled>Disabled State</Button>
                    <Button variant="primary" leftIcon={Award}>With Left Icon</Button>
                    <Button variant="secondary" rightIcon={ExternalLink}>With Right Icon</Button>
                    <IconButton icon={Bell} variant="secondary" ariaLabel="Notifications" />
                    <IconButton icon={Edit2} variant="ghost" ariaLabel="Edit Record" />
                    <IconButton icon={Trash2} variant="destructive" ariaLabel="Delete Record" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Section 2: Form Inputs */}
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>2. Form Inputs & Interactive Controls</CardTitle>
                  <CardDescription>
                    Accessible, high-contrast inputs with validation styling, helper cues, and clear states.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <Input
                    label="Student Full Name"
                    placeholder="e.g., Ananya Sharma"
                    required
                    helperText="As printed on 10th standard certificate"
                  />
                  <Input
                    label="Official Email Address"
                    type="email"
                    placeholder="student@college.edu"
                    defaultValue="student@demo.college.edu"
                  />
                  <Input
                    label="Portal Password"
                    type="password"
                    placeholder="Enter confidential password"
                    required
                  />
                  <Select
                    label="Academic Stream / Branch"
                    required
                    defaultValue="mpc"
                    options={[
                      { value: 'mpc', label: 'MPC (Mathematics, Physics, Chemistry)' },
                      { value: 'bipc', label: 'BiPC (Biology, Physics, Chemistry)' },
                      { value: 'ma', label: 'MA (Mathematics, Accountancy)' },
                    ]}
                  />
                  <Input
                    label="Validation Error State"
                    defaultValue="invalid-admission-no"
                    error="Admission number format must match ADM-YYYY-XXX"
                  />
                  <Input
                    label="Disabled Field"
                    defaultValue="Permanent Hall Ticket #48291"
                    disabled
                    helperText="Fixed system identifier"
                  />
                </div>

                <div>
                  <Textarea
                    label="Administrative Notes / Remarks"
                    placeholder="Record counseling notes or remarks here..."
                    rows={3}
                  />
                </div>

                <Divider label="Selection Controls" />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div className="space-y-3">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-[#627386]">
                      Checkboxes
                    </h5>
                    <Checkbox
                      label="SMS Notifications"
                      description="Send daily attendance alerts to parent mobile"
                      checked={checkboxChecked}
                      onChange={(e) => setCheckboxChecked(e.target.checked)}
                    />
                    <Checkbox
                      label="Fee Payment Confirmation"
                      description="Send instant payment receipts to email"
                      defaultChecked
                    />
                    <Checkbox label="Disabled option" disabled />
                  </div>

                  <div className="space-y-3">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-[#627386]">
                      Radio Groups
                    </h5>
                    <Radio
                      name="branch_radio"
                      value="mpc"
                      label="MPC Stream"
                      checked={selectedRadio === 'mpc'}
                      onChange={() => setSelectedRadio('mpc')}
                    />
                    <Radio
                      name="branch_radio"
                      value="bipc"
                      label="BiPC Stream"
                      checked={selectedRadio === 'bipc'}
                      onChange={() => setSelectedRadio('bipc')}
                    />
                    <Radio
                      name="branch_radio"
                      value="ma"
                      label="MA Stream"
                      checked={selectedRadio === 'ma'}
                      onChange={() => setSelectedRadio('ma')}
                    />
                  </div>

                  <div className="space-y-3">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-[#627386]">
                      Toggle Switches
                    </h5>
                    <Switch
                      label="Online Admission Portal"
                      description="Accepting new student applications"
                      checked={switchChecked}
                      onChange={(e) => setSwitchChecked(e.target.checked)}
                    />
                    <Switch
                      label="Automatic Late Fee"
                      description="Compute fine after due date"
                      defaultChecked={false}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Section 3: Cards & Surfaces */}
            <div>
              <h3 className="text-base font-semibold text-[#172B3A] mb-4">
                3. Cards, Panels & Metric Displays
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card variant="standard">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#627386]">Total Enrolled Students</p>
                      <h3 className="text-2xl font-bold text-[#172B3A] mt-1">1,248</h3>
                      <p className="text-2xs text-[#21865B] font-medium mt-1">↑ 12% from previous academic year</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#EEF5FA] text-[#183B56]">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                  </div>
                </Card>

                <Card variant="standard">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#627386]">Daily Attendance Rate</p>
                      <h3 className="text-2xl font-bold text-[#172B3A] mt-1">94.6%</h3>
                      <p className="text-2xs text-[#627386] font-medium mt-1">Across MPC, BiPC & MA branches</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#E8F5EE] text-[#21865B]">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                  </div>
                </Card>

                <Card variant="interactive" onClick={() => setConfirmOpen(true)}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#627386]">Pending Approvals</p>
                      <h3 className="text-2xl font-bold text-[#C58A28] mt-1">18</h3>
                      <p className="text-2xs text-[#C58A28] font-medium mt-1">Click to review applications</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[#FEF7EA] text-[#C58A28]">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            {/* Section 4: Badges, Avatars & Feedback */}
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>4. Indicators, Badges, Avatars & Alerts</CardTitle>
                  <CardDescription>
                    Contextual status pills, student avatars, and dismissible notification banners.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-3">
                    Status Badges
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary" dot>Primary Institutional</Badge>
                    <Badge variant="accent" dot>Gold Academic Accent</Badge>
                    <Badge variant="success" dot>Approved / Active</Badge>
                    <Badge variant="warning" dot>Pending Review</Badge>
                    <Badge variant="danger" dot>Payment Overdue</Badge>
                    <Badge variant="info" dot>Announcement</Badge>
                    <Badge variant="neutral">Draft Record</Badge>
                    <Badge variant="outline">Outlined Pill</Badge>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-3">
                    User Avatars
                  </h4>
                  <div className="flex items-center gap-4">
                    <Avatar name="Principal Sharma" size="xl" status="online" />
                    <Avatar name="Dr. Ramanathan" size="lg" status="online" />
                    <Avatar name="Aarav Reddy" size="md" status="away" />
                    <Avatar name="Kavya Nair" size="sm" status="busy" />
                    <Avatar name="Staff Desk" size="xs" status="offline" />
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#627386] mb-2">
                    Notification Alerts
                  </h4>
                  <Alert variant="info" title="Academic Schedule Notice" closable>
                    Mid-term practical examinations for 1st-year BiPC and MPC commence on Monday, 15th December.
                  </Alert>
                  <Alert variant="success" title="Payment Verified Successfully">
                    Fee receipt #RCPT-2026-8921 generated and dispatched to registered parent phone.
                  </Alert>
                  <Alert variant="warning" title="Admission Document Pending Verification" closable>
                    2 documents require physical verification at the Principal Administrative desk.
                  </Alert>
                  <Alert variant="danger" title="System Maintenance Notice">
                    Database backup scheduled tonight at 02:00 AM IST. Portal will be read-only for 15 minutes.
                  </Alert>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: COLOR TOKENS */}
        {activeTab === 'colors' && (
          <div className="space-y-8">
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>Institutional Palette Tokens</CardTitle>
                  <CardDescription>
                    Carefully chosen palette embodying academic trust, clarity, and institutional dignity.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172B3A] mb-3">
                    Primary Institutional Colors
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-[#183B56] text-white shadow-xs">
                      <p className="font-semibold text-sm">Primary Navy</p>
                      <p className="text-xs opacity-80 mt-1">#183B56</p>
                      <p className="text-2xs opacity-60 mt-2">Brand headers, primary actions</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#102A43] text-white shadow-xs">
                      <p className="font-semibold text-sm">Primary Dark</p>
                      <p className="text-xs opacity-80 mt-1">#102A43</p>
                      <p className="text-2xs opacity-60 mt-2">Sidebar, hover states</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#DCEAF3] text-[#183B56] border border-[#B6D2E5]">
                      <p className="font-semibold text-sm">Primary Light</p>
                      <p className="text-xs opacity-80 mt-1">#DCEAF3</p>
                      <p className="text-2xs opacity-70 mt-2">Tints, active pills</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#EEF5FA] text-[#183B56] border border-[#DCEAF3]">
                      <p className="font-semibold text-sm">Primary Subtle</p>
                      <p className="text-xs opacity-80 mt-1">#EEF5FA</p>
                      <p className="text-2xs opacity-70 mt-2">Hover backgrounds</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172B3A] mb-3">
                    Academic Accent Colors (Gold / Amber)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-[#C49A45] text-white shadow-xs">
                      <p className="font-semibold text-sm">Academic Gold</p>
                      <p className="text-xs opacity-80 mt-1">#C49A45</p>
                      <p className="text-2xs opacity-70 mt-2">Badges, achievements</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#9E7B32] text-white shadow-xs">
                      <p className="font-semibold text-sm">Accent Dark</p>
                      <p className="text-xs opacity-80 mt-1">#9E7B32</p>
                      <p className="text-2xs opacity-70 mt-2">Text on light gold</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#FDF6E2] text-[#9E7B32] border border-[#F5E3AD]">
                      <p className="font-semibold text-sm">Accent Light</p>
                      <p className="text-xs opacity-80 mt-1">#FDF6E2</p>
                      <p className="text-2xs opacity-70 mt-2">Highlight pill surface</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#FAF1D6] text-[#9E7B32] border border-[#F5E3AD]">
                      <p className="font-semibold text-sm">Accent Subtle</p>
                      <p className="text-xs opacity-80 mt-1">#FAF1D6</p>
                      <p className="text-2xs opacity-70 mt-2">Subtle alert tints</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#172B3A] mb-3">
                    Semantic Status Palette
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-[#E8F5EE] border border-[#A3D8BE] text-[#125638]">
                      <p className="font-semibold text-sm">Success (#21865B)</p>
                      <p className="text-xs mt-1">Paid fees, present attendance</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#FEF7EA] border border-[#F7D493] text-[#82570D]">
                      <p className="font-semibold text-sm">Warning (#C58A28)</p>
                      <p className="text-xs mt-1">Pending approval, dues soon</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#FDF1F1] border border-[#F4AEAE] text-[#8E2828]">
                      <p className="font-semibold text-sm">Danger (#C84C4C)</p>
                      <p className="text-xs mt-1">Overdue, absent mark</p>
                    </div>
                    <div className="p-4 rounded-lg bg-[#EDF5FB] border border-[#A8CEEA] text-[#1C4E72]">
                      <p className="font-semibold text-sm">Info (#3277A8)</p>
                      <p className="text-xs mt-1">Notices, system alerts</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 3: TYPOGRAPHY SCALE */}
        {activeTab === 'typography' && (
          <Card variant="standard" padding="lg">
            <CardHeader>
              <div>
                <CardTitle>Typography Hierarchy</CardTitle>
                <CardDescription>
                  Scaled for high legibility on desktop displays, tablet portals, and mobile student screens.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="space-y-6 divide-y divide-[#EEF2F6]">
                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Display / Hero Heading (36px / Bold)
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#172B3A] mt-1">
                    Intermediate College Management Portal
                  </h1>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Page Heading (24px / SemiBold)
                  </span>
                  <h2 className="text-2xl font-semibold text-[#172B3A] mt-1">
                    Student Enrollment & Academic Directory
                  </h2>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Section Heading (20px / SemiBold)
                  </span>
                  <h3 className="text-xl font-semibold text-[#172B3A] mt-1">
                    Branch Allocation: MPC, BiPC & MA Streams
                  </h3>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Card / Component Heading (16px / SemiBold)
                  </span>
                  <h4 className="text-base font-semibold text-[#172B3A] mt-1">
                    Fee Due Breakdown & Payment Schedule
                  </h4>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Body Text Regular (14px / Line-height 1.5)
                  </span>
                  <p className="text-sm text-[#172B3A] mt-1 max-w-3xl leading-relaxed">
                    The College Management System provides centralized administrative authority to the Principal
                    and management staff, facilitating real-time monitoring of attendance, continuous marks evaluation,
                    secure fee installment collections via Razorpay, and online admission application workflows.
                  </p>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Secondary Supporting Text (13px / Text Secondary)
                  </span>
                  <p className="text-xs text-[#627386] mt-1">
                    All student personal data is stored encrypted with Row Level Security policies applied in PostgreSQL.
                  </p>
                </div>

                <div className="pt-4">
                  <span className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
                    Data / Monospace Scale (12px / Monospace)
                  </span>
                  <p className="font-mono text-xs text-[#172B3A] mt-1">
                    SHA256: 41526694-5cec-4116-af2f-67ee07495663 | Latency: 1.25ms
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 4: DATA TABLE */}
        {activeTab === 'data-table' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <SearchBar
                value={searchValue}
                onChange={setSearchValue}
                placeholder="Filter student directory by roll # or name..."
              />
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" leftIcon={Filter}>
                  Filters
                </Button>
                <Button variant="secondary" size="sm" leftIcon={Download}>
                  Export CSV
                </Button>
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead sortable>Admission ID</TableHead>
                  <TableHead sortable>Student Name</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sortable>GPA / Marks</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sampleStudents.map((st) => (
                  <TableRow key={st.id} isInteractive>
                    <TableCell className="font-mono text-xs font-medium text-[#183B56]">
                      {st.id}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={st.name} size="sm" />
                        <span className="font-medium text-[#172B3A]">{st.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="primary">{st.branch}</Badge>
                    </TableCell>
                    <TableCell>{st.year}</TableCell>
                    <TableCell>
                      <Badge
                        variant={st.status === 'active' ? 'success' : st.status === 'pending' ? 'warning' : 'neutral'}
                        dot
                      >
                        {st.status.charAt(0).toUpperCase() + st.status.slice(1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-semibold">{st.gpa}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip content="Edit student profile">
                          <IconButton icon={Edit2} size="xs" variant="ghost" ariaLabel="Edit student" />
                        </Tooltip>
                        <Tooltip content="Archive record">
                          <IconButton icon={Trash2} size="xs" variant="destructive" ariaLabel="Delete student" />
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <Pagination
              currentPage={currentPage}
              totalPages={5}
              totalItems={24}
              pageSize={5}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </PageContainer>

      {/* Demo Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Student Admission Pre-Enrollment"
        description="Verify candidate eligibility requirements before provisional admission approval."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>
              Confirm Approval
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Alert variant="info">
            All candidates must submit verified 10th standard marksheets before permanent ID generation.
          </Alert>
          <Input label="Hall Ticket Number" placeholder="e.g., TS-2026-98124" required />
          <Select
            label="Assigned Branch"
            defaultValue="mpc"
            options={[
              { value: 'mpc', label: 'MPC — Mathematics, Physics, Chemistry' },
              { value: 'bipc', label: 'BiPC — Biology, Physics, Chemistry' },
            ]}
          />
        </div>
      </Modal>

      {/* Demo ConfirmDialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
        title="Approve Candidate Application?"
        message="This action will issue a provisional admission number and generate the primary tuition fee due entry."
        type="warning"
        confirmText="Approve Application"
      />

      {/* Demo Drawer */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Design System Token Inspector"
        description="Active CSS custom property variables and runtime institutional theme tokens."
      >
        <div className="space-y-4 text-xs font-mono">
          <div className="p-3 rounded bg-[#F0F3F6] border border-[#E1E7EC]">
            <p className="font-semibold text-[#183B56] mb-1">Color Tokens:</p>
            <p>--color-primary: #183B56</p>
            <p>--color-accent: #C49A45</p>
            <p>--color-bg-app: #F7F8FA</p>
            <p>--color-border: #E1E7EC</p>
          </div>
          <div className="p-3 rounded bg-[#F0F3F6] border border-[#E1E7EC]">
            <p className="font-semibold text-[#183B56] mb-1">Typography Tokens:</p>
            <p>--font-sans: 'Inter', system-ui, sans-serif</p>
            <p>--font-size-base: 1rem (16px)</p>
            <p>--line-height-normal: 1.5</p>
          </div>
          <div className="p-3 rounded bg-[#F0F3F6] border border-[#E1E7EC]">
            <p className="font-semibold text-[#183B56] mb-1">Z-Index Layers:</p>
            <p>--z-modal: 1400</p>
            <p>--z-dropdown: 1000</p>
            <p>--z-tooltip: 1700</p>
          </div>
        </div>
      </Drawer>
    </div>
  );
};

export default DesignSystemPreview;
