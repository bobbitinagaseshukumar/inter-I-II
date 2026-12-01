/**
 * Centralized Navigation Configuration
 * Stage 02 Part 02: Multi-Role Dashboard & Public Navigation Models
 */

import {
  Home,
  BookOpen,
  Users,
  Award,
  Calendar,
  CreditCard,
  FileText,
  MessageSquare,
  Bell,
  Settings,
  Shield,
  Clock,
  Layers,
  GraduationCap,
  Building,
  CheckSquare,
  FileCheck,
  DollarSign,
  UserCheck,
  HelpCircle,
  FolderOpen,
  BookMarked,
  Bookmark,
  Mail,
  Image,
  Palette,
  BarChart3,
  Globe,
  PlusCircle,
  Lock,
  UserPlus,
  Megaphone,
  Trophy,
  Wallet,
} from 'lucide-react';

/**
 * Public Website Navigation Links
 */
export const publicNavigation = [
  { label: 'Home', path: '/' },
  { label: 'About College', path: '/about' },
  { label: 'Academic Streams', path: '/branches' },
  { label: 'Faculty', path: '/faculty-directory' },
  { label: 'Campus & Facilities', path: '/facilities' },
  { label: 'Announcements', path: '/announcements' },
  { label: 'Contact', path: '/contact' },
];

/**
 * Public Website Footer Configuration
 */
export const publicFooterConfig = {
  institution: {
    name: 'College Management & Student Portal',
    code: 'INST-2026',
    description: 'Premier Intermediate educational institution fostering academic excellence, integrity, and future-ready leadership across MPC, BiPC, and MA streams.',
    accreditation: 'Recognized by State Board of Intermediate Education',
  },
  quickLinks: [
    { label: 'About Institution', path: '/about' },
    { label: 'Academic Streams & Branches', path: '/branches' },
    { label: 'Campus Facilities & Labs', path: '/facilities' },
    { label: 'Faculty Directory', path: '/faculty-directory' },
    { label: 'Academic Calendar', path: '/calendar' },
  ],
  academicStreams: [
    { label: 'MPC (Maths, Physics, Chemistry)', path: '/branches#mpc' },
    { label: 'BiPC (Biology, Physics, Chemistry)', path: '/branches#bipc' },
    { label: 'MA (Maths, Accountancy / Arts)', path: '/branches#ma' },
    { label: 'Laboratory Practical Training', path: '/facilities#labs' },
  ],
  studentResources: [
    { label: 'Student Portal Login', path: '/login' },
    { label: 'Parent Portal Login', path: '/login?role=parent' },
    { label: 'Online Fee Payment', path: '/login?redirect=/fees' },
    { label: 'Admissions Desk 2026-27', path: '/admissions' },
    { label: 'Student Grievance Redressal', path: '/grievance' },
  ],
  contact: {
    address: 'Institutional Campus, Educational Enclave, Hyderabad, Telangana — 500001',
    phone: '+91 (040) 2345-6789',
    admissionsPhone: '+91 98765-43210',
    email: 'admissions@collegeportal.edu',
    supportEmail: 'support@collegeportal.edu',
    officeHours: 'Monday – Saturday: 9:00 AM – 5:00 PM IST',
  },
  legal: {
    copyright: `© ${new Date().getFullYear()} College Management System. All institutional rights reserved.`,
    links: [
      { label: 'Privacy Policy', path: '/privacy' },
      { label: 'Terms & Conditions', path: '/terms' },
      { label: 'Anti-Ragging Policy', path: '/anti-ragging' },
      { label: 'Student Code of Conduct', path: '/code-of-conduct' },
    ],
  },
};

/**
 * Role-Based Dashboard Navigation Groups
 */
export const dashboardNavigations = {
  // 0. Chairman (Complete 19-Group College Management & Website Control Centre)
  chairman: [
    {
      id: 'exec',
      group: 'Executive Overview',
      icon: Shield,
      items: [
        { label: 'Executive Dashboard', path: '/dashboard/chairman', icon: Home },
        { label: 'Recent College Activity', path: '/dashboard/chairman/activity', icon: Clock },
      ],
    },
    {
      id: 'setup',
      group: 'Academic Institution Setup',
      icon: Building,
      items: [
        { label: 'Academic Year Dashboard', path: '/dashboard/chairman/academic-years', icon: Calendar },
        { label: 'All Academic Years', path: '/dashboard/chairman/academic-years/all', icon: Layers },
        { label: 'Create Academic Year', path: '/dashboard/chairman/academic-years/create', icon: PlusCircle },
        { label: 'Academic Calendar', path: '/dashboard/chairman/academic-years/calendar', icon: Calendar },
        { label: 'Academic Periods', path: '/dashboard/chairman/academic-years/periods', icon: Clock },
        { label: 'Admission Calendar', path: '/dashboard/chairman/academic-years/admissions-calendar', icon: UserCheck },
        { label: 'Examination Calendar', path: '/dashboard/chairman/academic-years/examinations-calendar', icon: FileCheck },
        { label: 'Fee Collection Calendar', path: '/dashboard/chairman/academic-years/fee-calendar', icon: Wallet },
        { label: 'Holiday Management', path: '/dashboard/chairman/academic-years/holidays', icon: CheckSquare },
        { label: 'Academic Events', path: '/dashboard/chairman/academic-years/events', icon: Megaphone },
        { label: 'Year Configuration', path: '/dashboard/chairman/academic-years/configuration', icon: Settings },
        { label: 'Year Transition', path: '/dashboard/chairman/academic-years/transition', icon: GraduationCap },
        { label: 'Academic Year Comparison', path: '/dashboard/chairman/academic-years/comparison', icon: BarChart3 },
        { label: 'Previous Year Archives', path: '/dashboard/chairman/academic-years/archives', icon: FolderOpen },
        { label: 'Section Management', path: '/dashboard/chairman/sections', icon: Building },
      ],
    },
    {
      id: 'branches',
      group: 'Branch Management',
      icon: Layers,
      items: [
        { label: 'Branch Dashboard', path: '/dashboard/chairman/branches', icon: Layers },
        { label: 'All Branches', path: '/dashboard/chairman/branches/all', icon: BookMarked },
        { label: 'Create New Branch', path: '/dashboard/chairman/branches/create', icon: PlusCircle },
        { label: 'Branch Details', path: '/dashboard/chairman/branches/details', icon: FileText },
        { label: 'Branch Configuration', path: '/dashboard/chairman/branches/configuration', icon: Settings },
        { label: 'Branch Coordinators', path: '/dashboard/chairman/branches/coordinators', icon: UserCheck },
        { label: 'Faculty Assignments', path: '/dashboard/chairman/branches/faculty', icon: Users },
        { label: 'Branch Subjects', path: '/dashboard/chairman/branches/subjects', icon: BookOpen },
        { label: 'Branch Sections', path: '/dashboard/chairman/branches/sections', icon: Building },
        { label: 'Branch Capacity Management', path: '/dashboard/chairman/branches/capacity', icon: BarChart3 },
        { label: 'Admission Availability', path: '/dashboard/chairman/branches/admissions', icon: CheckSquare },
        { label: 'Academic Year Mapping', path: '/dashboard/chairman/branches/year-mapping', icon: Calendar },
        { label: 'Branch-wise Students', path: '/dashboard/chairman/branches/students', icon: GraduationCap },
        { label: 'Branch-wise Attendance', path: '/dashboard/chairman/branches/attendance', icon: Clock },
        { label: 'Branch-wise Examination Performance', path: '/dashboard/chairman/branches/examinations', icon: Award },
        { label: 'Branch-wise Fee Overview', path: '/dashboard/chairman/branches/fees', icon: Wallet },
        { label: 'Branch Comparison', path: '/dashboard/chairman/branches/comparison', icon: Trophy },
        { label: 'Branch Reports', path: '/dashboard/chairman/branches/reports', icon: FileCheck },
        { label: 'Archived Branches', path: '/dashboard/chairman/branches/archived', icon: FolderOpen },
        { label: 'Custom Branch Fields', path: '/dashboard/chairman/branches/custom-fields', icon: Settings },
      ],
    },
    {
      id: 'admissions',
      group: 'Admissions Management',
      icon: UserCheck,
      items: [
        { label: 'Admission Campaigns', path: '/dashboard/chairman/admissions/campaigns', icon: Megaphone },
        { label: 'Admission Applications', path: '/dashboard/chairman/admissions/applications', icon: FileText },
        { label: 'Approval Centre', path: '/dashboard/chairman/admissions/approvals', icon: CheckSquare },
      ],
    },
    {
      id: 'students',
      group: 'Student Management',
      icon: GraduationCap,
      items: [
        { label: 'All Students & Profiles', path: '/dashboard/chairman/students', icon: Users },
        { label: 'Add / Enroll Student', path: '/dashboard/chairman/students/add', icon: UserPlus },
        { label: 'Student Transfers & Status', path: '/dashboard/chairman/students/transfers', icon: FileCheck },
      ],
    },
    {
      id: 'faculty',
      group: 'Faculty & Staff Management',
      icon: Users,
      items: [
        { label: 'All Faculty & Staff', path: '/dashboard/chairman/faculty', icon: Users },
        { label: 'Add Faculty / Staff', path: '/dashboard/chairman/faculty/add', icon: UserPlus },
        { label: 'Subject & Section Assignments', path: '/dashboard/chairman/faculty/assignments', icon: BookOpen },
      ],
    },
    {
      id: 'academics',
      group: 'Academic Operations',
      icon: BookOpen,
      items: [
        { label: 'Subjects & Syllabus', path: '/dashboard/chairman/academics/subjects', icon: BookMarked },
        { label: 'Timetable Management', path: '/dashboard/chairman/academics/timetables', icon: Clock },
        { label: 'Classrooms & Labs', path: '/dashboard/chairman/academics/classrooms', icon: Building },
        { label: 'Documents & Homework', path: '/dashboard/chairman/academics/documents', icon: FolderOpen },
      ],
    },
    {
      id: 'attendance',
      group: 'Attendance Management',
      icon: CheckSquare,
      items: [
        { label: 'Today & College Attendance', path: '/dashboard/chairman/attendance', icon: CheckSquare },
        { label: 'Attendance Corrections', path: '/dashboard/chairman/attendance/corrections', icon: FileCheck },
        { label: 'Shortage & Monthly Reports', path: '/dashboard/chairman/attendance/reports', icon: BarChart3 },
      ],
    },
    {
      id: 'exams',
      group: 'Examination & Results',
      icon: Award,
      items: [
        { label: 'Examinations & Schedules', path: '/dashboard/chairman/examinations', icon: Calendar },
        { label: 'Create New Examination', path: '/dashboard/chairman/examinations/create', icon: PlusCircle },
        { label: 'Marks Monitoring & Results', path: '/dashboard/chairman/examinations/results', icon: Award },
      ],
    },
    {
      id: 'fees',
      group: 'Fee & Financial Management',
      icon: DollarSign,
      items: [
        { label: 'Fee & Treasury Overview', path: '/dashboard/chairman/fees/dashboard', icon: Wallet },
        { label: 'Fee Categories & Structures', path: '/dashboard/chairman/fees/categories', icon: Layers },
        { label: 'Assign Fee to Students', path: '/dashboard/chairman/fees/assign', icon: UserCheck },
        { label: 'Transactions, Online & Cash', path: '/dashboard/chairman/fees/transactions', icon: CreditCard },
        { label: 'UTR Proofs & Receipts', path: '/dashboard/chairman/fees/utr', icon: FileCheck },
        { label: 'Outstanding Dues & Reports', path: '/dashboard/chairman/fees/dues', icon: BarChart3 },
      ],
    },
    {
      id: 'accountants',
      group: 'Accountant Management',
      icon: Wallet,
      items: [
        { label: 'Accountant Profiles & Add', path: '/dashboard/chairman/accountants', icon: Users },
        { label: 'Accountant Permissions', path: '/dashboard/chairman/accountants/permissions', icon: Lock },
        { label: 'Daily Cash & Activity Logs', path: '/dashboard/chairman/accountants/activity', icon: FileText },
      ],
    },
    {
      id: 'comms',
      group: 'Communication Centre',
      icon: Mail,
      items: [
        { label: 'Circular Management', path: '/dashboard/chairman/communication/circulars', icon: FileText },
        { label: 'Audience Announcements', path: '/dashboard/chairman/communication/announcements', icon: Megaphone },
        { label: 'Official Email Centre', path: '/dashboard/chairman/communication/email', icon: Mail },
        { label: 'Website & App Notifications', path: '/dashboard/chairman/communication/notifications', icon: Bell },
      ],
    },
    {
      id: 'complaints',
      group: 'Complaints & Grievances',
      icon: MessageSquare,
      items: [
        { label: 'All Complaints Queue', path: '/dashboard/chairman/complaints', icon: MessageSquare },
        { label: 'Unresolved Escalations', path: '/dashboard/chairman/complaints/unresolved', icon: HelpCircle },
      ],
    },
    {
      id: 'publications',
      group: 'College Publications',
      icon: Trophy,
      items: [
        { label: 'Toppers Management', path: '/dashboard/chairman/publications/toppers', icon: Trophy },
        { label: 'Student & Faculty Achievements', path: '/dashboard/chairman/publications/achievements', icon: Award },
        { label: 'College News & Events', path: '/dashboard/chairman/publications/news', icon: Megaphone },
        { label: 'Photo & Video Gallery', path: '/dashboard/chairman/publications/gallery', icon: Image },
      ],
    },
    {
      id: 'website',
      group: 'Website Content Management',
      icon: Globe,
      items: [
        { label: 'Homepage Editor & Preview', path: '/dashboard/chairman/website/homepage', icon: Globe },
        { label: 'College Information', path: '/dashboard/chairman/website/college-info', icon: Building },
        { label: 'Public Branches Control', path: '/dashboard/chairman/website/branches', icon: Layers },
        { label: 'Central Media Library', path: '/dashboard/chairman/website/media-library', icon: Image },
        { label: 'Footer & Contact Editor', path: '/dashboard/chairman/website/footer', icon: FileText },
        { label: 'Reviews Moderation', path: '/dashboard/chairman/website/reviews', icon: MessageSquare },
      ],
    },
    {
      id: 'design',
      group: 'Website Design & Customization',
      icon: Palette,
      items: [
        { label: 'Theme Colors, Fonts & Layout', path: '/dashboard/chairman/design/theme', icon: Palette },
        { label: 'Login Page Designer', path: '/dashboard/chairman/design/login-portal', icon: GraduationCap },
      ],
    },
    {
      id: 'users',
      group: 'User Accounts & Permissions',
      icon: Lock,
      items: [
        { label: 'User Governance Directory', path: '/dashboard/chairman/users', icon: Users },
        { label: 'Role Permissions Matrix', path: '/dashboard/chairman/permissions', icon: Lock },
      ],
    },
    {
      id: 'reports',
      group: 'Reports & Analytics',
      icon: BarChart3,
      items: [
        { label: 'Executive Report Centre', path: '/dashboard/chairman/reports', icon: BarChart3 },
      ],
    },
    {
      id: 'audit',
      group: 'Security & Audit Logs',
      icon: FileCheck,
      items: [
        { label: 'Administrative Audit Logs', path: '/dashboard/chairman/audit', icon: FileCheck },
      ],
    },
    {
      id: 'settings',
      group: 'System Settings',
      icon: Settings,
      items: [
        { label: 'System Preferences', path: '/dashboard/chairman/settings/system', icon: Settings },
        { label: 'Custom Module Creator', path: '/dashboard/chairman/custom-modules', icon: PlusCircle },
      ],
    },
  ],

  // 1. Super Admin
  super_admin: [
    {
      group: 'System Governance',
      items: [
        { label: 'Overview', path: '/dashboard/super-admin', icon: Shield },
        { label: 'Institution Settings', path: '/dashboard/super-admin/settings', icon: Settings },
        { label: 'Audit Logs', path: '/dashboard/super-admin/audit-logs', icon: FileCheck },
      ],
    },
    {
      group: 'Administration',
      items: [
        { label: 'User Directory', path: '/dashboard/super-admin/users', icon: Users },
        { label: 'Academic Structure', path: '/dashboard/super-admin/academics', icon: Layers },
      ],
    },
  ],

  // 2. Principal (College Operational Command)
  principal: [
    {
      group: 'Operations Overview',
      items: [
        { label: 'Principal Dashboard', path: '/dashboard/principal', icon: Home },
        { label: 'Student Directory', path: '/dashboard/principal/students', icon: GraduationCap },
        { label: 'Admissions Review', path: '/dashboard/principal/admissions', icon: UserCheck, badge: 'Queue' },
        { label: 'Faculty Directory', path: '/dashboard/principal/faculty', icon: Users },
        { label: 'Branches & Sections', path: '/dashboard/principal/branches', icon: Layers },
      ],
    },
    {
      group: 'Academics & Finance',
      items: [
        { label: 'Timetable Management', path: '/dashboard/principal/timetables', icon: Clock },
        { label: 'Attendance Monitoring', path: '/dashboard/principal/attendance', icon: CheckSquare },
        { label: 'Marks & Examinations', path: '/dashboard/principal/marks', icon: Award },
        { label: 'Fees Management', path: '/dashboard/principal/fees', icon: DollarSign },
      ],
    },
    {
      group: 'Administration',
      items: [
        { label: 'Complaints Redressal', path: '/dashboard/principal/complaints', icon: MessageSquare },
        { label: 'Announcements & Events', path: '/dashboard/principal/announcements', icon: Bell },
        { label: 'College Reviews', path: '/dashboard/principal/reviews', icon: BookOpen },
        { label: 'Website Settings', path: '/dashboard/principal/settings', icon: Settings },
      ],
    },
  ],

  // 3. Admin Staff
  admin_staff: [
    {
      group: 'Operations',
      items: [
        { label: 'Admin Dashboard', path: '/dashboard/admin', icon: Home },
        { label: 'Student Records', path: '/dashboard/admin/students', icon: GraduationCap },
        { label: 'Attendance Monitoring', path: '/dashboard/admin/attendance', icon: CheckSquare },
        { label: 'Timetable Scheduling', path: '/dashboard/admin/timetable', icon: Clock },
      ],
    },
    {
      group: 'Communication',
      items: [
        { label: 'Announcements', path: '/dashboard/admin/announcements', icon: Bell },
        { label: 'Helpdesk Inquiries', path: '/dashboard/admin/helpdesk', icon: HelpCircle },
      ],
    },
  ],

  // 4. Faculty / Lecturer
  faculty: [
    {
      group: 'Teaching & Classroom',
      items: [
        { label: 'Faculty Dashboard', path: '/dashboard/faculty', icon: Home },
        { label: 'Classes & Timetable', path: '/dashboard/faculty/timetable', icon: Clock },
        { label: 'Attendance Entry', path: '/dashboard/faculty/attendance', icon: CheckSquare },
        { label: 'Marks Entry', path: '/dashboard/faculty/marks', icon: Award },
        { label: 'Assignments', path: '/dashboard/faculty/homework', icon: FileText },
      ],
    },
    {
      group: 'Academic Tools',
      items: [
        { label: 'Student Performance', path: '/dashboard/faculty/performance', icon: Users },
        { label: 'Study Materials', path: '/dashboard/faculty/materials', icon: FolderOpen },
        { label: 'Exam Invigilation', path: '/dashboard/faculty/exams', icon: Calendar },
        { label: 'Announcements', path: '/dashboard/faculty/announcements', icon: Bell },
        { label: 'Library E-Resources', path: '/dashboard/faculty/library', icon: BookMarked },
        { label: 'Profile & Password', path: '/dashboard/faculty/profile', icon: Settings },
      ],
    },
  ],

  // 5. Student Portal
  student: [
    {
      group: 'Digital Campus',
      items: [
        { label: 'Dashboard', path: '/dashboard/student', icon: Home },
        { label: 'My Profile & ID', path: '/dashboard/student/profile', icon: Users },
        { label: 'Attendance', path: '/dashboard/student/attendance', icon: CheckSquare },
        { label: 'Timetable', path: '/dashboard/student/timetable', icon: Clock },
        { label: 'Marks & Results', path: '/dashboard/student/marks', icon: Award },
        { label: 'Assignments', path: '/dashboard/student/homework', icon: FileText },
        { label: 'Exams & Hall Ticket', path: '/dashboard/student/exams', icon: Calendar },
      ],
    },
    {
      group: 'Campus Services',
      items: [
        { label: 'Fees & Payments', path: '/dashboard/student/fees', icon: CreditCard },
        { label: 'Library', path: '/dashboard/student/library', icon: BookMarked },
        { label: 'Study Materials', path: '/dashboard/student/materials', icon: BookOpen },
        { label: 'Announcements & Events', path: '/dashboard/student/announcements', icon: Bell },
        { label: 'Documents & Certs', path: '/dashboard/student/documents', icon: FolderOpen },
        { label: 'Complaints / Requests', path: '/dashboard/student/complaints', icon: MessageSquare },
        { label: 'Settings', path: '/dashboard/student/settings', icon: Settings },
      ],
    },
  ],

  // 6. Parent Portal (Simple & Easy to Use)
  parent: [
    {
      group: 'Child Progress',
      items: [
        { label: 'Dashboard', path: '/dashboard/parent', icon: Home },
        { label: 'Child Profile', path: '/dashboard/parent/profile', icon: Users },
        { label: 'Attendance', path: '/dashboard/parent/attendance', icon: CheckSquare },
        { label: 'Marks & Results', path: '/dashboard/parent/marks', icon: Award },
        { label: 'Timetable & Tasks', path: '/dashboard/parent/timetable', icon: Clock },
      ],
    },
    {
      group: 'Fees & School Updates',
      items: [
        { label: 'Fees & Receipts', path: '/dashboard/parent/fees', icon: CreditCard },
        { label: 'Announcements & Events', path: '/dashboard/parent/announcements', icon: Bell },
        { label: 'Teacher Remarks', path: '/dashboard/parent/remarks', icon: MessageSquare },
        { label: 'Requests & Docs', path: '/dashboard/parent/documents', icon: FolderOpen },
        { label: 'Settings', path: '/dashboard/parent/settings', icon: Settings },
      ],
    },
  ],

  // 7. Accountant
  accountant: [
    {
      group: 'Treasury & Operations',
      items: [
        { label: 'Accountant Dashboard', path: '/dashboard/accountant', icon: Home },
        { label: 'Payment Verification', path: '/dashboard/accountant/verification', icon: CheckSquare },
        { label: 'Cash Payments', path: '/dashboard/accountant/collect', icon: DollarSign },
        { label: 'Student Accounts', path: '/dashboard/accountant/dues', icon: Users },
      ],
    },
    {
      group: 'Ledgers & Reports',
      items: [
        { label: 'Transactions & Receipts', path: '/dashboard/accountant/reconciliation', icon: FileCheck },
        { label: 'Fee Categories', path: '/dashboard/accountant/categories', icon: Layers },
        { label: 'Reports & Cash Register', path: '/dashboard/accountant/reports', icon: FileText },
        { label: 'Account Settings', path: '/dashboard/accountant/settings', icon: Settings },
      ],
    },
  ],

  // 8. Admission Staff
  admission_staff: [
    {
      group: 'Admissions Pipeline',
      items: [
        { label: 'Admissions Desk', path: '/dashboard/admissions', icon: Home },
        { label: 'New Applications', path: '/dashboard/admissions/applications', icon: FileText, badge: 'Review' },
        { label: 'Document Verification', path: '/dashboard/admissions/documents', icon: FileCheck },
        { label: 'Provisional Enrollments', path: '/dashboard/admissions/enrollment', icon: UserCheck },
      ],
    },
  ],

  // 9. Chief Librarian
  librarian: [
    {
      group: 'Library Command',
      items: [
        { label: 'Library Dashboard', path: '/library', icon: Home },
        { label: 'Circulation Desk (Issue/Return)', path: '/library', icon: BookMarked },
        { label: 'Book Catalogue & Copies', path: '/library', icon: BookOpen },
        { label: 'Library Members', path: '/library', icon: Users },
      ],
    },
    {
      group: 'Services & Operations',
      items: [
        { label: 'Reservations & Waitlist', path: '/library', icon: Clock },
        { label: 'Overdue & Fines Center', path: '/library', icon: DollarSign },
        { label: 'Acquisitions & Periodicals', path: '/library', icon: FileText },
        { label: 'Digital Library & Audits', path: '/library', icon: Shield },
      ],
    },
  ],
};

/**
 * Safe Navigation Retriever
 * Gracefully defaults if the role is unrecognized or omitted.
 */
export const getNavigationForRole = (role) => {
  if (!role || typeof role !== 'string') {
    return dashboardNavigations.student;
  }
  const normalized = role.toLowerCase().trim();
  return dashboardNavigations[normalized] || dashboardNavigations.principal;
};

export default {
  publicNavigation,
  publicFooterConfig,
  dashboardNavigations,
  getNavigationForRole,
};
