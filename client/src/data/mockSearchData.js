/**
 * Fictional Sample Search & Command Records for Global Search & Command Palette
 * Stage 02 Part 05
 * 
 * NOTE: These are strictly isolated demonstration records. They are NOT connected
 * to any live database or student records.
 */

export const mockSearchEntities = [
  // Students
  {
    id: 's1',
    type: 'student',
    category: 'Students',
    title: 'Aarav Sharma',
    subtitle: 'Roll: 24MPC001 • 1st Year MPC (Section A)',
    badge: '1st Yr MPC',
    status: 'active',
  },
  {
    id: 's2',
    type: 'student',
    category: 'Students',
    title: 'Priya K. Patel',
    subtitle: 'Roll: 23BPC042 • 2nd Year BiPC (Section B)',
    badge: '2nd Yr BiPC',
    status: 'active',
  },
  {
    id: 's3',
    type: 'student',
    category: 'Students',
    title: 'Rohan Deshmukh',
    subtitle: 'Roll: 24MEC015 • 1st Year MEC (Section A)',
    badge: '1st Yr MEC',
    status: 'active',
  },
  {
    id: 's4',
    type: 'student',
    category: 'Students',
    title: 'Sneha Reddy',
    subtitle: 'Roll: 23MPC088 • 2nd Year MPC (Section C)',
    badge: '2nd Yr MPC',
    status: 'active',
  },

  // Faculty
  {
    id: 'f1',
    type: 'faculty',
    category: 'Faculty & Staff',
    title: 'Dr. V. S. Rao, Ph.D.',
    subtitle: 'HOD, Department of Physics • Senior Faculty',
    badge: 'Physics Dept',
    status: 'active',
  },
  {
    id: 'f2',
    type: 'faculty',
    category: 'Faculty & Staff',
    title: 'Prof. M. Ananya',
    subtitle: 'Associate Professor, Mathematics (Inter 1 & 2)',
    badge: 'Mathematics',
    status: 'active',
  },
  {
    id: 'f3',
    type: 'faculty',
    category: 'Faculty & Staff',
    title: 'Dr. Ramesh Chandra',
    subtitle: 'Head of Chemistry Laboratories',
    badge: 'Chemistry Dept',
    status: 'active',
  },

  // Parents
  {
    id: 'p1',
    type: 'parent',
    category: 'Parents & Guardians',
    title: 'Suresh Sharma',
    subtitle: 'Parent of Aarav Sharma (1st Yr MPC)',
    badge: 'Guardian',
    status: 'active',
  },

  // Academic Modules & Topics
  {
    id: 'm1',
    type: 'academic',
    category: 'Academics & Syllabus',
    title: 'Junior Inter Mathematics 1A Syllabus',
    subtitle: 'Functions, Matrices, Vector Algebra & Trigonometry',
    badge: 'Maths 1A',
    status: 'published',
  },
  {
    id: 'm2',
    type: 'academic',
    category: 'Academics & Syllabus',
    title: 'Intermediate Physics Practical Record Guidelines',
    subtitle: 'Vernier Callipers, Screw Gauge, Simple Pendulum',
    badge: 'Lab Manual',
    status: 'published',
  },

  // Announcements & Documents
  {
    id: 'a1',
    type: 'announcement',
    category: 'Announcements',
    title: 'Pre-Final Examination Schedule 2026',
    subtitle: 'Theory & Practical exam timetable for 1st & 2nd Year',
    badge: 'Examination',
    status: 'published',
  },
  {
    id: 'a2',
    type: 'announcement',
    category: 'Announcements',
    title: 'Board Exam Hall Ticket Verification Notice',
    subtitle: 'Last date for candidate photo correction is Dec 20',
    badge: 'Urgent',
    status: 'pending',
  },
];

export const mockCommandPaletteActions = [
  // Navigation Commands
  {
    id: 'cmd-home',
    group: 'Navigation',
    title: 'Go to Public Home',
    shortcut: 'G H',
    path: '/home',
    iconName: 'Home',
  },
  {
    id: 'cmd-dev',
    group: 'Navigation',
    title: 'Go to Development Overview',
    shortcut: 'G D',
    path: '/development',
    iconName: 'LayoutDashboard',
  },
  {
    id: 'cmd-components',
    group: 'Navigation',
    title: 'Open Component Library Lab',
    shortcut: 'G C',
    path: '/development/components',
    iconName: 'Layers',
  },
  {
    id: 'cmd-analytics',
    group: 'Navigation',
    title: 'Open Analytics & Charts Lab',
    shortcut: 'G A',
    path: '/development/analytics',
    iconName: 'BarChart2',
  },
  {
    id: 'cmd-layouts',
    group: 'Navigation',
    title: 'Open Layout Shells Preview',
    shortcut: 'G L',
    path: '/development/layouts',
    iconName: 'Layout',
  },
  {
    id: 'cmd-design-system',
    group: 'Navigation',
    title: 'Open Design Tokens Preview',
    shortcut: 'G T',
    path: '/development/design-system',
    iconName: 'Palette',
  },
  {
    id: 'cmd-login',
    group: 'Navigation',
    title: 'Go to Portal Login',
    shortcut: 'G P',
    path: '/login',
    iconName: 'LogIn',
  },

  // Academic Quick Actions (Future Placeholders)
  {
    id: 'cmd-mark-attendance',
    group: 'Quick Actions',
    title: 'Mark Period Biometric Attendance',
    shortcut: 'A M',
    actionCode: 'ACTION_ATTENDANCE',
    iconName: 'UserCheck',
  },
  {
    id: 'cmd-add-student',
    group: 'Quick Actions',
    title: 'Enroll New Student Application',
    shortcut: 'A S',
    actionCode: 'ACTION_ENROLL',
    iconName: 'UserPlus',
  },
  {
    id: 'cmd-publish-announcement',
    group: 'Quick Actions',
    title: 'Publish Collegiate Announcement',
    shortcut: 'A A',
    actionCode: 'ACTION_ANNOUNCEMENT',
    iconName: 'Megaphone',
  },
  {
    id: 'cmd-collect-fee',
    group: 'Quick Actions',
    title: 'Record Offline / Cash Fee Receipt',
    shortcut: 'A F',
    actionCode: 'ACTION_FEE',
    iconName: 'CreditCard',
  },
  {
    id: 'cmd-export-report',
    group: 'Quick Actions',
    title: 'Generate Term Attendance Audit Report',
    shortcut: 'A R',
    actionCode: 'ACTION_REPORT',
    iconName: 'FileText',
  },
];

export const mockNotifications = [
  {
    id: 'notif-1',
    category: 'Examination',
    title: 'Pre-Final Examination Schedule Released',
    message: 'The official timetable for Intermediate 1st & 2nd Year is now available for download.',
    time: '12 mins ago',
    unread: true,
  },
  {
    id: 'notif-2',
    category: 'Fees',
    title: 'Online Fee Payment Confirmed (₹42,500)',
    message: 'Receipt #RCP-2026-984 generated for Roll #24MPC012 via Razorpay gateway.',
    time: '45 mins ago',
    unread: true,
  },
  {
    id: 'notif-3',
    category: 'Attendance',
    title: 'Biometric Attendance Alert - 2nd Year MEC',
    message: 'Attendance rate for Section A fell below 80% this morning (77.8%).',
    time: '2 hours ago',
    unread: true,
  },
  {
    id: 'notif-4',
    category: 'Admission',
    title: 'New Online Admission Application #ADM-782',
    message: 'Applicant K. V. Harshita applied for 1st Year BiPC (Medical Stream).',
    time: 'Yesterday',
    unread: false,
  },
  {
    id: 'notif-5',
    category: 'General',
    title: 'Annual College Sports Meet Meeting Notice',
    message: 'Physical Directors and Class In-charges requested to assemble at 4:00 PM.',
    time: '2 days ago',
    unread: false,
  },
];
