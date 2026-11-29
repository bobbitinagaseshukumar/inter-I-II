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
    BY_STUDENT: (studentId) => `/attendance/student/${studentId}`,
  },
  MARKS: {
    BASE: '/marks',
    BY_STUDENT: (studentId) => `/marks/student/${studentId}`,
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
