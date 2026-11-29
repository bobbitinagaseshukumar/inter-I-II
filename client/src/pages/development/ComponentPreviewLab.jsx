import React, { useState } from 'react';
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  UserCheck,
  Edit,
  Eye,
  Download,
  Upload,
  Calendar,
  Phone,
  Clock,
  Sparkles,
  FileText,
  Filter,
  Search,
  Bell,
  GraduationCap,
  Plus,
} from 'lucide-react';
import {
  Button,
  IconButton,
  Input,
  Textarea,
  Select,
  PhoneInput,
  DateInput,
  TimeInput,
  DateTimeInput,
  MultiSelect,
  FileUpload,
  Checkbox,
  Radio,
  Switch,
  FormField,
  Badge,
  StatusBadge,
  Avatar,
  AvatarGroup,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  ProfileCard,
  KeyValueList,
  Divider,
  Tooltip,
  Modal,
  ConfirmDialog,
  Drawer,
  Dropdown,
  DropdownItem,
  DropdownDivider,
  ActionMenu,
  Tabs,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  DataTable,
  Spinner,
  Skeleton,
  Alert,
  ProgressBar,
  CircularProgress,
  FilterChips,
  FilterPanel,
  DateRangeFilter,
} from '../../components/ui';
import {
  PageContainer,
  PageHeader,
  ContentSection,
  ResponsiveGrid,
  DashboardCard,
  SectionHeader,
  LoadingSection,
  EmptyState,
  SearchBar,
} from '../../components/common';
import { useToast } from '../../hooks/useToast';
import { useFormValidation } from '../../hooks/useFormValidation';
import { validators } from '../../utils/validation';

export const ComponentPreviewLab = () => {
  const toast = useToast();

  // Navigation tabs for the lab
  const [activeLabTab, setActiveLabTab] = useState('forms-validation');

  // Interactive dialog states
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  // Table interactive selection
  const [selectedStudentRows, setSelectedStudentRows] = useState([]);
  const [isTableLoading, setIsTableLoading] = useState(false);

  // Active filter chips state
  const [activeFilters, setActiveFilters] = useState([
    { key: 'branch', label: 'Branch', value: 'MPC' },
    { key: 'year', label: 'Year', value: '1st Year' },
    { key: 'status', label: 'Status', value: 'Active' },
  ]);

  // Form Validation Demo setup
  const validationSchema = {
    fullName: [validators.required, validators.minLength(3)],
    email: [validators.required, validators.email],
    phone: [validators.required, validators.phone],
    branch: [validators.required],
    password: [validators.required, validators.password],
  };

  const {
    values: formValues,
    errors: formErrors,
    touched: formTouched,
    handleChange: handleFormChange,
    handleBlur: handleFormBlur,
    validateAll: validateFormAll,
    resetForm: resetFormDemo,
  } = useFormValidation(
    { fullName: '', email: '', phone: '', branch: '', password: '' },
    validationSchema
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (validateFormAll()) {
      toast.success(`Candidate "${formValues.fullName}" validated and registered cleanly!`, 'Admission Validated');
    } else {
      toast.error('Please correct highlighted validation errors in the form.', 'Validation Failed');
    }
  };

  // Sample student dataset for DataTable
  const studentsDataset = [
    { id: 'ADM-2026-101', name: 'Aarav Sharma', branch: 'MPC', year: '1st Year', attendance: '96%', feeStatus: 'paid', status: 'active', gpa: '9.8' },
    { id: 'ADM-2026-102', name: 'Diya Patel', branch: 'BiPC', year: '2nd Year', attendance: '92%', feeStatus: 'paid', status: 'approved', gpa: '9.4' },
    { id: 'ADM-2026-103', name: 'Rohan Varma', branch: 'MPC', year: '2nd Year', attendance: '88%', feeStatus: 'pending', status: 'pending', gpa: '8.9' },
    { id: 'ADM-2026-104', name: 'Ananya Reddy', branch: 'MA', year: '1st Year', attendance: '95%', feeStatus: 'overdue', status: 'overdue', gpa: '9.1' },
    { id: 'ADM-2026-105', name: 'Kavya Nair', branch: 'BiPC', year: '1st Year', attendance: '74%', feeStatus: 'paid', status: 'late', gpa: '8.2' },
    { id: 'ADM-2026-106', name: 'Siddharth Rao', branch: 'MPC', year: '1st Year', attendance: '91%', feeStatus: 'paid', status: 'active', gpa: '9.0' },
  ];

  // DataTable column definitions
  const tableColumns = [
    {
      header: 'Student ID',
      accessor: 'id',
      sortable: true,
      cell: (row) => <span className="font-mono text-xs font-semibold text-[#183B56]">{row.id}</span>,
    },
    {
      header: 'Student Name',
      accessor: 'name',
      sortable: true,
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={row.name} size="sm" />
          <span className="font-medium text-[#172B3A]">{row.name}</span>
        </div>
      ),
    },
    {
      header: 'Branch',
      accessor: 'branch',
      sortable: true,
      cell: (row) => <Badge variant="primary">{row.branch}</Badge>,
    },
    {
      header: 'Year',
      accessor: 'year',
    },
    {
      header: 'Attendance',
      accessor: 'attendance',
      sortable: true,
      cell: (row) => (
        <div className="flex items-center gap-2">
          <ProgressBar value={parseInt(row.attendance, 10)} size="sm" showPercentage={false} variant={parseInt(row.attendance, 10) >= 85 ? 'success' : 'warning'} className="w-16" />
          <span className="font-mono text-xs font-semibold">{row.attendance}</span>
        </div>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      accessor: 'actions',
      align: 'right',
      cell: (row) => (
        <ActionMenu
          actions={[
            { label: 'View Profile', icon: Eye, onClick: () => toast.info(`Viewing profile of ${row.name}`) },
            { label: 'Edit Marks', icon: Edit, onClick: () => toast.info(`Editing marks of ${row.name}`) },
            { label: 'Download Hall Ticket', icon: Download, onClick: () => toast.success(`Generated Hall Ticket for ${row.id}`) },
            { divider: true },
            { label: 'Archive Record', icon: Trash2, destructive: true, onClick: () => setConfirmDeleteOpen(true) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172B3A] pb-16">
      {/* Top Banner */}
      <div className="bg-[#102A43] text-white border-b border-[#183B56] px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#C49A45] text-white font-bold tracking-wider uppercase text-2xs">
              Stage 02 Part 03
            </span>
            <span className="text-[#DCEAF3] font-medium">
              Complete UI Component Library, Form Validation & Interactive Lab
            </span>
          </div>
          <div className="flex items-center gap-4 text-[#8FBAD7]">
            <span>16 Interactive Subsystems</span>
            <span>Production Ready</span>
          </div>
        </div>
      </div>

      <PageContainer>
        <PageHeader
          title="Component Architecture Lab"
          subtitle="Explore the complete reusable UI component system, form validation engine, tables, file uploader, and notification infrastructure."
          breadcrumbs={[
            { label: 'System Home', href: '/' },
            { label: 'Development', href: '/development' },
            { label: 'Component Library Lab' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={Bell}
                onClick={() => toast.success('Instant toast notification dispatched cleanly!', 'Live Toast Demo')}
              >
                Trigger Toast
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={Plus}
                onClick={() => setModalOpen(true)}
              >
                Open Modal Demo
              </Button>
            </div>
          }
        />

        {/* Lab Navigation Tabs */}
        <div className="mb-8">
          <Tabs
            variant="pills"
            activeTab={activeLabTab}
            onChange={setActiveLabTab}
            tabs={[
              { id: 'forms-validation', label: 'Advanced Forms & Validation', badge: '10' },
              { id: 'tables-data', label: 'Data Tables & Lists', badge: '6' },
              { id: 'badges-status', label: '16 Status Badges & Avatars', badge: '16' },
              { id: 'feedback-overlays', label: 'Modals, Drawers & Feedback', badge: '8' },
            ]}
          />
        </div>

        {/* TAB 1: ADVANCED FORMS & VALIDATION */}
        {activeLabTab === 'forms-validation' && (
          <div className="space-y-8">
            {/* Live Client Validation Showcase */}
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>1. Live Client-Side Form Validation Demo</CardTitle>
                  <CardDescription>
                    Powered by reusable <code>validators</code> and <code>useFormValidation</code> hook. Tests required fields, email format, phone checks, and password rules.
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleFormSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <FormField
                      label="Candidate Full Name"
                      required
                      error={formTouched.fullName ? formErrors.fullName : null}
                    >
                      <Input
                        placeholder="e.g. Diya Sharma"
                        value={formValues.fullName}
                        onChange={(e) => handleFormChange('fullName', e.target.value)}
                        onBlur={() => handleFormBlur('fullName')}
                        error={formTouched.fullName ? formErrors.fullName : null}
                      />
                    </FormField>

                    <FormField
                      label="Official Email Address"
                      required
                      error={formTouched.email ? formErrors.email : null}
                    >
                      <Input
                        type="email"
                        placeholder="diya@college.edu"
                        value={formValues.email}
                        onChange={(e) => handleFormChange('email', e.target.value)}
                        onBlur={() => handleFormBlur('email')}
                        error={formTouched.email ? formErrors.email : null}
                      />
                    </FormField>

                    <FormField
                      label="Contact Mobile Number"
                      required
                      error={formTouched.phone ? formErrors.phone : null}
                    >
                      <PhoneInput
                        placeholder="98765 43210"
                        value={formValues.phone}
                        onChange={(e) => handleFormChange('phone', e.target.value)}
                        onBlur={() => handleFormBlur('phone')}
                        error={formTouched.phone ? formErrors.phone : null}
                      />
                    </FormField>

                    <FormField
                      label="Academic Stream"
                      required
                      error={formTouched.branch ? formErrors.branch : null}
                    >
                      <Select
                        placeholder="Select branch..."
                        value={formValues.branch}
                        onChange={(e) => handleFormChange('branch', e.target.value)}
                        onBlur={() => handleFormBlur('branch')}
                        error={formTouched.branch ? formErrors.branch : null}
                        options={[
                          { value: 'mpc', label: 'MPC (Maths, Physics, Chemistry)' },
                          { value: 'bipc', label: 'BiPC (Biology, Physics, Chemistry)' },
                          { value: 'ma', label: 'MA (Maths, Accountancy)' },
                        ]}
                      />
                    </FormField>

                    <FormField
                      label="Portal Password"
                      required
                      helperText="Min 8 chars, 1 uppercase, 1 number"
                      error={formTouched.password ? formErrors.password : null}
                    >
                      <Input
                        type="password"
                        placeholder="Enter secure password"
                        value={formValues.password}
                        onChange={(e) => handleFormChange('password', e.target.value)}
                        onBlur={() => handleFormBlur('password')}
                        error={formTouched.password ? formErrors.password : null}
                      />
                    </FormField>

                    <div className="flex items-end gap-3 pb-1">
                      <Button type="submit" variant="primary">
                        Validate & Register
                      </Button>
                      <Button type="button" variant="secondary" onClick={() => resetFormDemo()}>
                        Reset Form
                      </Button>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Specialized Input Controls */}
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>2. Date, Time, Multi-Select & File Upload Controls</CardTitle>
                  <CardDescription>
                    Native accessible selectors for academic scheduling, document upload, and subject allocations.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <DateInput
                    label="Date of Birth (DOB)"
                    defaultValue="2008-05-14"
                    helperText="Candidate birth date verification"
                  />
                  <TimeInput
                    label="Lecture Timing"
                    defaultValue="09:30"
                    helperText="Classroom lecture start time"
                  />
                  <DateTimeInput
                    label="Practical Examination Session"
                    defaultValue="2026-12-15T10:00"
                    helperText="Laboratory exam appointment"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <MultiSelect
                    label="Elective Academic Subjects"
                    placeholder="Choose elective subjects..."
                    defaultValue={['physics_lab', 'sanskrit']}
                    options={[
                      { value: 'physics_lab', label: 'Physics Practical Lab' },
                      { value: 'chem_lab', label: 'Chemistry Practical Lab' },
                      { value: 'biology_lab', label: 'Biology Practical Lab' },
                      { value: 'sanskrit', label: 'Sanskrit Language' },
                      { value: 'telugu', label: 'Telugu Second Language' },
                      { value: 'hindi', label: 'Hindi Second Language' },
                    ]}
                  />

                  <FileUpload
                    label="Upload 10th Marks Memo & TC"
                    maxSizeMb={5}
                    accept=".pdf, .jpg, .png"
                    helperText="Upload scanned original certificate (Max 5 MB)"
                    onChange={(files) => toast.info(`${files.length} document(s) staged for verification`)}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: DATA TABLES & LISTS */}
        {activeLabTab === 'tables-data' && (
          <div className="space-y-8">
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>Enterprise Data Table with Row Selection & Action Menus</CardTitle>
                  <CardDescription>
                    Configured for high-throughput records with sortable columns, row selection checkboxes, select-all header, and 3-dot row action menus.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="xs"
                    variant="outline"
                    leftIcon={Filter}
                    onClick={() => setFilterPanelOpen((prev) => !prev)}
                  >
                    Filter View
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => {
                      setIsTableLoading(true);
                      setTimeout(() => setIsTableLoading(false), 1000);
                    }}
                  >
                    Simulate Loading
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Active Filter Chips */}
                <FilterChips
                  filters={activeFilters}
                  onRemove={(key) => setActiveFilters((prev) => prev.filter((f) => f.key !== key))}
                  onClearAll={() => setActiveFilters([])}
                />

                {/* Collapsible Filter Panel */}
                <FilterPanel
                  isOpen={filterPanelOpen}
                  onClose={() => setFilterPanelOpen(false)}
                  onApply={() => {
                    setFilterPanelOpen(false);
                    toast.success('Filters applied to dataset cleanly!');
                  }}
                  onReset={() => {
                    setActiveFilters([]);
                    toast.info('All table filters cleared.');
                  }}
                >
                  <DateRangeFilter
                    startDate="2026-06-01"
                    endDate="2026-12-31"
                  />
                </FilterPanel>

                {/* Selected Rows Banner */}
                {selectedStudentRows.length > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-[#EEF5FA] border border-[#DCEAF3] text-xs">
                    <span className="font-semibold text-[#183B56]">
                      {selectedStudentRows.length} candidate(s) selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button size="xs" variant="primary" onClick={() => setConfirmApproveOpen(true)}>
                        Approve Selected
                      </Button>
                      <Button size="xs" variant="destructive" onClick={() => setConfirmDeleteOpen(true)}>
                        Archive Selected
                      </Button>
                    </div>
                  </div>
                )}

                {/* Live DataTable Component */}
                <DataTable
                  columns={tableColumns}
                  data={studentsDataset}
                  selectable
                  selectedRows={selectedStudentRows}
                  onSelectionChange={setSelectedStudentRows}
                  loading={isTableLoading}
                  pageSize={4}
                />
              </CardContent>
            </Card>

            {/* Profile Card & Key-Value Metadata Demo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ProfileCard
                name="Aarav Sharma"
                role="Student"
                identifier="ROLL: 26-MPC-A-042"
                branch="MPC"
                year="1st Year"
                status="active"
                email="aarav.sharma@college.edu"
                phone="+91 98480 22334"
                stats={[
                  { label: 'Attendance', value: '96.4%' },
                  { label: 'Cumulative GPA', value: '9.8' },
                  { label: 'Fee Due', value: '₹ 0.00' },
                ]}
                action={
                  <Button variant="secondary" size="xs" fullWidth>
                    View Comprehensive Dossier
                  </Button>
                }
              />

              <Card variant="standard" padding="md">
                <SectionHeader
                  title="Official Academic Credentials"
                  description="Key-value institutional registry metadata"
                />
                <div className="pt-4">
                  <KeyValueList
                    columns={2}
                    items={[
                      { key: 'Admission Number', value: 'ADM-2026-0042' },
                      { key: 'Section Allocation', value: 'Section A (Room 204)' },
                      { key: 'Father / Guardian', value: 'R. K. Sharma' },
                      { key: 'Blood Group', value: 'O +ve' },
                      { key: 'Fee Category', value: 'General Merit' },
                      { key: 'Scholarship Status', value: 'Eligible (Full Tuition)' },
                    ]}
                  />
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 3: 16 STATUS BADGES & AVATARS */}
        {activeLabTab === 'badges-status' && (
          <div className="space-y-8">
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>Centralized 16-State Institutional Status Badges</CardTitle>
                  <CardDescription>
                    Maps all future administrative and academic states to standard design tokens with contrast-safe labels and dot indicators.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    'active', 'approved', 'completed', 'paid',
                    'present', 'published', 'pending', 'in_progress',
                    'late', 'submitted', 'inactive', 'rejected',
                    'unpaid', 'overdue', 'absent', 'draft',
                  ].map((st) => (
                    <div key={st} className="p-3 rounded-lg border border-[#E1E7EC] bg-[#F7F8FA] flex items-center justify-between">
                      <span className="text-xs font-mono text-[#627386]">{st}</span>
                      <StatusBadge status={st} size="sm" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>Avatar & Avatar Group Systems</CardTitle>
                  <CardDescription>
                    Individual profile avatars with status indicator dots alongside grouped team representation with overflow counters.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#627386] mb-3">
                    Faculty Council Representation (Avatar Group)
                  </h4>
                  <AvatarGroup
                    size="lg"
                    max={4}
                    users={[
                      { name: 'Dr. Ramanathan' },
                      { name: 'Prof. Anjali' },
                      { name: 'Dr. Subramanian' },
                      { name: 'Prof. Suresh' },
                      { name: 'Dr. Meenakshi' },
                      { name: 'Prof. Venkatesh' },
                    ]}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 4: MODALS, DRAWERS & FEEDBACK */}
        {activeLabTab === 'feedback-overlays' && (
          <div className="space-y-8">
            <Card variant="standard" padding="lg">
              <CardHeader>
                <div>
                  <CardTitle>Interactive Modals, Drawers & Action Confirmation Dialogs</CardTitle>
                  <CardDescription>
                    Accessible overlay components featuring backdrop blur, Escape-key handling, and scroll lock.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" onClick={() => setModalOpen(true)}>
                    Standard Form Modal
                  </Button>
                  <Button variant="outline" onClick={() => setDrawerOpen(true)}>
                    Side Drawer Panel
                  </Button>
                  <Button variant="destructive" onClick={() => setConfirmDeleteOpen(true)}>
                    Delete Confirmation
                  </Button>
                  <Button variant="success" onClick={() => setConfirmApproveOpen(true)}>
                    Approve Confirmation
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Progress & Circular Indicators */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card variant="standard" padding="md">
                <SectionHeader
                  title="Linear Progress Indicators"
                  description="Term syllabus completion and fee recovery metrics"
                />
                <div className="space-y-4 pt-4">
                  <ProgressBar label="1st Year MPC Physics Syllabus" value={78} variant="primary" />
                  <ProgressBar label="Tuition Fee Target Collection" value={92} variant="success" />
                  <ProgressBar label="Admission Seat Allotment" value={45} variant="warning" />
                </div>
              </Card>

              <Card variant="standard" padding="md">
                <SectionHeader
                  title="Circular Progress Indicators"
                  description="High-level dashboard radial KPI gauges"
                />
                <div className="flex items-center justify-around pt-6">
                  <div className="text-center">
                    <CircularProgress value={94} variant="success" size={64} />
                    <p className="text-2xs font-bold uppercase text-[#627386] mt-2">Attendance</p>
                  </div>
                  <div className="text-center">
                    <CircularProgress value={88} variant="primary" size={64} />
                    <p className="text-2xs font-bold uppercase text-[#627386] mt-2">Pass Rate</p>
                  </div>
                  <div className="text-center">
                    <CircularProgress value={62} variant="accent" size={64} />
                    <p className="text-2xs font-bold uppercase text-[#627386] mt-2">Hostel Occupancy</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}
      </PageContainer>

      {/* Modal Dialog Demo */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Academic Examination"
        description="Configure examination details for Intermediate 1st & 2nd Year branches."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                toast.success('Examination schedule published successfully!');
              }}
            >
              Publish Schedule
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Examination Title" defaultValue="Quarterly Practical Evaluation" />
          <Select
            label="Target Branch"
            defaultValue="mpc"
            options={[
              { value: 'mpc', label: 'MPC Stream (Mathematics, Physics, Chemistry)' },
              { value: 'bipc', label: 'BiPC Stream (Biology, Physics, Chemistry)' },
              { value: 'ma', label: 'MA Stream (Mathematics, Accountancy)' },
            ]}
          />
          <DateInput label="Exam Date" defaultValue="2026-12-18" />
        </div>
      </Modal>

      {/* Confirm Dialog: Delete */}
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          toast.warning('Record archived into cold storage.');
        }}
        title="Archive Candidate Record?"
        message="This action will remove the student from active class rosters and suspend portal access."
        type="danger"
        confirmText="Confirm Archive"
      />

      {/* Confirm Dialog: Approve */}
      <ConfirmDialog
        isOpen={confirmApproveOpen}
        onClose={() => setConfirmApproveOpen(false)}
        onConfirm={() => {
          setConfirmApproveOpen(false);
          toast.success('Admission applications approved!');
        }}
        title="Approve Admission Applications?"
        message="This action will generate permanent roll numbers and create primary tuition fee ledger items."
        type="success"
        confirmText="Approve Candidates"
      />

      {/* Drawer Demo */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Academic Stream Configuration"
        description="Configure stream subjects, credit units, and lab requirements."
      >
        <div className="space-y-4 text-xs">
          <Alert variant="info">
            Intermediate curriculum conforms to Board of Intermediate Education guidelines.
          </Alert>
          <Input label="Stream Title" defaultValue="MPC (Mathematics, Physics, Chemistry)" />
          <Input label="Total Credits" defaultValue="100 Credits" />
          <Textarea label="Syllabus Highlights" defaultValue="Advanced Calculus, Mechanics, Organic Chemistry, Thermodynamics." />
        </div>
      </Drawer>
    </div>
  );
};

export default ComponentPreviewLab;
