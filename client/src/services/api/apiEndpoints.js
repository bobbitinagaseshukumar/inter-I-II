/**
 * Centralized REST API endpoints catalog.
 * Version prefix: /api/v1 (handled by apiClient baseURL)
 */

export const API_ENDPOINTS = {
  HEALTH: '/health',
  SETTINGS: {
    PUBLIC: '/settings/public',
  },
  BRANCHES: {
    LIST: '/branches',
    DETAIL: (id) => `/branches/${id}`,
  },
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    REFRESH: '/auth/refresh',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
  },
  STUDENTS: {
    LIST: '/students',
    PROFILE: (id) => `/students/${id}/profile`,
  },
  FACULTY: {
    LIST: '/faculty',
    PROFILE: (id) => `/faculty/${id}`,
  },
  ATTENDANCE: {
    BASE: '/attendance',
    POLICY: '/attendance/policy',
    FACULTY_CLASSES: '/attendance/faculty/classes',
    STUDENTS_ENROLLED: '/attendance/students/enrolled',
    SESSIONS: '/attendance/sessions',
    SESSION_BY_ID: (id) => `/attendance/sessions/${id}`,
    DAILY_OVERVIEW: '/attendance/daily-overview',
    BY_STUDENT: (studentId) => `/attendance/student/${studentId}`,
    BY_PARENT: (studentId) => `/attendance/parent/${studentId}`,
    LEAVES: '/attendance/leaves',
    LEAVE_REVIEW: (id) => `/attendance/leaves/${id}/review`,
    CORRECTIONS: '/attendance/corrections',
    CORRECTION_REVIEW: (id) => `/attendance/corrections/${id}/review`,
    LATE_ARRIVAL: '/attendance/late-arrival',
    EARLY_DEPARTURE: '/attendance/early-departure',
    SHORTAGE_REPORT: '/attendance/reports/shortage',
    EXCEL_TEMPLATE: '/attendance/excel/template',
    EXCEL_VALIDATE: '/attendance/excel/validate',
  },
  MARKS: {
    BASE: '/marks',
    CONFIGS: '/marks/configs',
    SESSIONS: '/marks/sessions',
    SESSION_BY_ID: (id) => `/marks/sessions/${id}`,
    BULK_MARKS: (id) => `/marks/sessions/${id}/bulk`,
    SUBMIT_SESSION: (id) => `/marks/sessions/${id}/submit`,
    VERIFY_SESSION: (id) => `/marks/sessions/${id}/verify`,
    APPROVE_SESSION: (id) => `/marks/sessions/${id}/approve`,
    PUBLISH_SESSION: (id) => `/marks/sessions/${id}/publish`,
    CORRECTIONS: '/marks/corrections',
    CORRECTION_REVIEW: (id) => `/marks/corrections/${id}/review`,
    BY_STUDENT: (studentId) => `/marks/student/${studentId}`,
    BY_PARENT: (studentId) => `/marks/parent/${studentId}`,
    REPORT_CARD: (studentId) => `/marks/report-cards/${studentId}`,
    ANALYTICS: '/marks/analytics/overview',
    EXCEL_TEMPLATE: '/marks/excel/template',
    EXCEL_VALIDATE: '/marks/excel/validate',
  },
  FEES: {
    BASE: '/fees',
    MY_FEES: '/fees/my-fees',
  },
  PAYMENTS: {
    CREATE_ORDER: '/payments/create-order',
    VERIFY: '/payments/verify',
  },
  ADMISSIONS: {
    APPLY: '/admissions/apply',
    LIST: '/admissions',
  },
  COMPLAINTS: {
    BASE: '/complaints',
  },
  TIMETABLE: {
    BASE: '/timetable',
  },
};

export default API_ENDPOINTS;
