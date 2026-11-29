export const ROLES = {
  CHAIRMAN: 'chairman',
  SUPER_ADMIN: 'super_admin',
  PRINCIPAL: 'principal',
  ADMIN_STAFF: 'admin_staff',
  FACULTY: 'faculty',
  STUDENT: 'student',
  PARENT: 'parent',
  ACCOUNTANT: 'accountant',
  ADMISSION_STAFF: 'admission_staff',
  LIBRARIAN: 'librarian',
};

export const ROLE_HIERARCHY = {
  [ROLES.CHAIRMAN]: 100,
  [ROLES.SUPER_ADMIN]: 100,
  [ROLES.PRINCIPAL]: 90,
  [ROLES.ADMIN_STAFF]: 70,
  [ROLES.LIBRARIAN]: 65,
  [ROLES.ACCOUNTANT]: 60,
  [ROLES.ADMISSION_STAFF]: 60,
  [ROLES.FACULTY]: 50,
  [ROLES.PARENT]: 20,
  [ROLES.STUDENT]: 10,
};
