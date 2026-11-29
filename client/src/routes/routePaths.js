/**
 * Centralized Route Paths definition.
 * Eliminates hardcoded route strings across frontend components.
 */

export const ROUTES = {
  // Primary Entry & Development
  ROOT: '/',
  DEVELOPMENT: '/development',
  DESIGN_SYSTEM: '/development/design-system',
  LAYOUT_PREVIEW: '/development/layouts',
  COMPONENT_LAB: '/development/components',
  ANALYTICS_LAB: '/development/analytics',
  SEARCH_NAV_LAB: '/development/search-navigation',
  RESPONSIVE_LAB: '/development/responsive',
  MOTION_LAB: '/development/motion',
  TIMETABLE: '/timetables',
  ACADEMIC_DOCUMENTS: '/academic-documents',
  HOMEWORK: '/homework',
  ATTENDANCE: '/attendance',
  MARKS: '/marks',
  EXAMINATIONS: '/examinations',
  FEES: '/fees',
  ADMISSIONS: '/admissions',
  STUDENTS: '/students',
  ACADEMICS: '/academics',
  LIBRARY: '/library',
  ADMIN_LIBRARY: '/admin/library',

  // Public College Information
  HOME: '/home',
  ABOUT: '/about',
  BRANCHES: '/branches',
  FACILITIES: '/facilities',
  CONTACT: '/contact',

  // Authentication
  LOGIN: '/login',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  VERIFY_EMAIL: '/verify-email',

  // Role Namespaces (Future Stages)
  CHAIRMAN: {
    ROOT: '/dashboard/chairman',
    SETTINGS: '/dashboard/chairman/settings',
    ACCOUNTS: '/dashboard/chairman/accounts',
  },
  SUPER_ADMIN: {
    ROOT: '/dashboard/super-admin',
  },
  STUDENT: {
    ROOT: '/student',
    DASHBOARD: '/student/dashboard',
    ATTENDANCE: '/student/attendance',
    MARKS: '/student/marks',
    FEES: '/student/fees',
    TIMETABLE: '/student/timetable',
    LIBRARY: '/student/library',
  },
  PARENT: {
    ROOT: '/parent',
    DASHBOARD: '/parent/dashboard',
    ATTENDANCE: '/parent/attendance',
    MARKS: '/parent/marks',
    FEES: '/parent/fees',
  },
  FACULTY: {
    ROOT: '/faculty',
    DASHBOARD: '/faculty/dashboard',
    ATTENDANCE: '/faculty/attendance',
    MARKS: '/faculty/marks',
    TIMETABLE: '/faculty/timetable',
    LIBRARY: '/faculty/library',
  },
  LIBRARIAN: {
    ROOT: '/librarian',
    DASHBOARD: '/librarian/dashboard',
    CIRCULATION: '/librarian/circulation',
    CATALOGUE: '/librarian/catalogue',
  },
  PRINCIPAL: {
    ROOT: '/principal',
    DASHBOARD: '/principal/dashboard',
    STUDENTS: '/principal/students',
    FACULTY: '/principal/faculty',
    BRANCHES: '/principal/branches',
    FEES: '/principal/fees',
    COMPLAINTS: '/principal/complaints',
    SETTINGS: '/principal/settings',
  },
  ADMIN: {
    ROOT: '/admin',
    DASHBOARD: '/admin/dashboard',
    STUDENTS: '/admin/students',
  },
  ACCOUNTANT: {
    ROOT: '/accountant',
    DASHBOARD: '/accountant/dashboard',
    FEE_COLLECTION: '/accountant/fees',
  },
  ADMISSION: {
    ROOT: '/admission',
    APPLY: '/admission/apply',
    TRACK: '/admission/track',
    DASHBOARD: '/admission/dashboard',
  },

  // Fallback Catch-all
  NOT_FOUND: '*',
};

export default ROUTES;
