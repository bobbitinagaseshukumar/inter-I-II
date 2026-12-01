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
  // 0. Chairman (Board-Level Executive Oversight)
  chairman: [
    {
      group: 'Executive Oversight',
      items: [
        { label: 'Executive Dashboard', path: '/dashboard/chairman', icon: Shield },
        { label: 'Financial Ledgers', path: '/dashboard/chairman/financial-control', icon: DollarSign },
        { label: 'Fee Governance', path: '/dashboard/chairman/fees', icon: CreditCard },
        { label: 'Transactions & Receipts', path: '/dashboard/chairman/receipts', icon: FileCheck },
        { label: 'Security & Audit Logs', path: '/dashboard/chairman/audit', icon: FileText },
      ],
    },
    {
      group: 'Institutional Governance',
      items: [
        { label: 'Admissions & Students', path: '/dashboard/chairman/admissions', icon: UserCheck },
        { label: 'Faculty & Staff', path: '/dashboard/chairman/registrations', icon: Layers },
        { label: 'Academics & Timetable', path: '/dashboard/chairman/timetables', icon: Clock },
        { label: 'Publications Hub', path: '/dashboard/chairman/publications', icon: Bell },
        { label: 'User Accounts', path: '/dashboard/chairman/accounts', icon: Users },
        { label: 'Reviews Moderation', path: '/dashboard/chairman/reviews', icon: MessageSquare },
        { label: 'Website & Settings', path: '/dashboard/chairman/settings', icon: Settings },
        { label: '3D Login Design', path: '/dashboard/chairman/portal-design', icon: GraduationCap },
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
