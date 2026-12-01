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
  // 0. Chairman (Supreme Institutional Command)
  chairman: [
    {
      group: 'Supreme Governance',
      items: [
        { label: 'Chairman Command Desk', path: '/dashboard/chairman', icon: Shield },
        { label: 'Admissions Control', path: '/dashboard/chairman/admissions', icon: UserCheck },
        { label: 'Financial Control', path: '/dashboard/chairman/financial-control', icon: Building },
        { label: 'Fee Governance', path: '/dashboard/chairman/fees', icon: DollarSign },
        { label: 'Website & Branding Settings', path: '/dashboard/chairman/settings', icon: Settings },
        { label: 'Security & Audit Logs', path: '/dashboard/chairman/audit', icon: FileCheck },
      ],
    },
    {
      group: 'Institutional Authority',
      items: [
        { label: 'Faculty & Students', path: '/dashboard/chairman/registrations', icon: Layers },
        { label: 'Publications Hub', path: '/dashboard/chairman/publications', icon: Bell },
        { label: '3D Login Portal Design', path: '/dashboard/chairman/portal-design', icon: GraduationCap },
        { label: 'User Accounts Governance', path: '/dashboard/chairman/accounts', icon: Users },
        { label: 'Reviews Moderation', path: '/dashboard/chairman/reviews', icon: MessageSquare },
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

  // 2. Principal (Central Executive Authority)
  principal: [
    {
      group: 'Central Command',
      items: [
        { label: 'Executive Dashboard', path: '/dashboard/principal', icon: Home },
        { label: 'Daily Attendance KPI', path: '/dashboard/principal/attendance', icon: CheckSquare },
        { label: 'Academic Performance', path: '/dashboard/principal/marks', icon: Award },
        { label: 'Revenue & Fee Summary', path: '/dashboard/principal/fees', icon: DollarSign },
      ],
    },
    {
      group: 'Academics & Branches',
      items: [
        { label: 'Branch Management', path: '/dashboard/principal/branches', icon: Layers },
        { label: 'Faculty Directory', path: '/dashboard/principal/faculty', icon: Users },
        { label: 'Student Directory', path: '/dashboard/principal/students', icon: GraduationCap },
        { label: 'Admissions Review', path: '/dashboard/principal/admissions', icon: UserCheck, badge: 'New' },
      ],
    },
    {
      group: 'Communication',
      items: [
        { label: 'Complaints Redressal', path: '/dashboard/principal/complaints', icon: MessageSquare },
        { label: 'Official Announcements', path: '/dashboard/principal/announcements', icon: Bell },
        { label: 'Institutional Settings', path: '/dashboard/principal/settings', icon: Settings },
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
      group: 'Classroom & Teaching',
      items: [
        { label: 'Faculty Workspace', path: '/dashboard/faculty', icon: Home },
        { label: 'Mark Attendance', path: '/dashboard/faculty/attendance', icon: CheckSquare },
        { label: 'Marks & Grading', path: '/dashboard/faculty/marks', icon: Award },
        { label: 'Timetable', path: '/dashboard/faculty/timetable', icon: Clock },
      ],
    },
    {
      group: 'Coursework',
      items: [
        { label: 'Homework Assignments', path: '/dashboard/faculty/homework', icon: FileText },
        { label: 'Study Resources', path: '/dashboard/faculty/materials', icon: FolderOpen },
        { label: 'Library & E-Resources', path: '/dashboard/faculty/library', icon: BookMarked },
      ],
    },
  ],

  // 5. Student Portal
  student: [
    {
      group: 'My Academics',
      items: [
        { label: 'Student Dashboard', path: '/dashboard/student', icon: Home },
        { label: 'My Attendance', path: '/dashboard/student/attendance', icon: CheckSquare },
        { label: 'Examination Marks', path: '/dashboard/student/marks', icon: Award },
        { label: 'Class Timetable', path: '/dashboard/student/timetable', icon: Clock },
      ],
    },
    {
      group: 'Services & Fees',
      items: [
        { label: 'Library Self-Service', path: '/dashboard/student/library', icon: BookMarked },
        { label: 'Fee Dues & Receipts', path: '/dashboard/student/fees', icon: CreditCard },
        { label: 'Study Materials', path: '/dashboard/student/materials', icon: BookOpen },
        { label: 'File Grievance', path: '/dashboard/student/complaints', icon: MessageSquare },
      ],
    },
  ],

  // 6. Parent Portal
  parent: [
    {
      group: 'Ward Monitoring',
      items: [
        { label: 'Parent Dashboard', path: '/dashboard/parent', icon: Home },
        { label: 'Ward Attendance', path: '/dashboard/parent/attendance', icon: CheckSquare },
        { label: 'Performance Report', path: '/dashboard/parent/marks', icon: Award },
      ],
    },
    {
      group: 'Financials & Communication',
      items: [
        { label: 'Online Fee Payment', path: '/dashboard/parent/fees', icon: CreditCard },
        { label: 'Teacher Remarks', path: '/dashboard/parent/remarks', icon: MessageSquare },
        { label: 'Announcements', path: '/dashboard/parent/announcements', icon: Bell },
      ],
    },
  ],

  // 7. Accountant
  accountant: [
    {
      group: 'Finance & Accounting',
      items: [
        { label: 'Accountant Overview', path: '/dashboard/accountant', icon: Home },
        { label: 'Collect Fees', path: '/dashboard/accountant/collect', icon: DollarSign },
        { label: 'Outstanding Dues', path: '/dashboard/accountant/dues', icon: CreditCard },
        { label: 'Payment Reconciliation', path: '/dashboard/accountant/reconciliation', icon: FileCheck },
        { label: 'Financial Reports', path: '/dashboard/accountant/reports', icon: FileText },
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
