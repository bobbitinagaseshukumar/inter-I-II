/**
 * Client-side Form Validation Foundation
 * Stage 02 Part 03: Reusable validator rules and human-readable feedback
 */

export const validators = {
  required: (value, fieldName = 'This field') => {
    if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
      return `${fieldName} is required.`;
    }
    if (Array.isArray(value) && value.length === 0) {
      return `Please select at least one ${fieldName.toLowerCase()}.`;
    }
    return null;
  },

  email: (value) => {
    if (!value) return null;
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/;
    if (!emailRegex.test(value)) {
      return 'Please enter a valid email address (e.g., student@college.edu).';
    }
    return null;
  },

  phone: (value) => {
    if (!value) return null;
    const cleanPhone = value.replace(/[\s\-\(\)\+]/g, '');
    if (!/^\d{10,12}$/.test(cleanPhone)) {
      return 'Please enter a valid 10-digit mobile or contact number.';
    }
    return null;
  },

  minLength: (min) => (value, fieldName = 'This field') => {
    if (!value) return null;
    if (String(value).length < min) {
      return `${fieldName} must be at least ${min} characters long.`;
    }
    return null;
  },

  maxLength: (max) => (value, fieldName = 'This field') => {
    if (!value) return null;
    if (String(value).length > max) {
      return `${fieldName} must not exceed ${max} characters.`;
    }
    return null;
  },

  numericRange: (min, max) => (value, fieldName = 'This value') => {
    if (value === '' || value === null || value === undefined) return null;
    const num = Number(value);
    if (isNaN(num)) return `${fieldName} must be a valid number.`;
    if (min !== undefined && num < min) return `${fieldName} cannot be less than ${min}.`;
    if (max !== undefined && num > max) return `${fieldName} cannot exceed ${max}.`;
    return null;
  },

  password: (value) => {
    if (!value) return null;
    if (value.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (!/[A-Z]/.test(value)) {
      return 'Password must contain at least one uppercase letter (A-Z).';
    }
    if (!/[0-9]/.test(value)) {
      return 'Password must contain at least one numerical digit (0-9).';
    }
    return null;
  },

  matches: (targetValue, targetFieldName = 'Password') => (value) => {
    if (!value) return null;
    if (value !== targetValue) {
      return `Does not match ${targetFieldName.toLowerCase()}.`;
    }
    return null;
  },

  custom: (fn, defaultMessage = 'Validation failed') => (value, fieldName) => {
    const result = fn(value);
    if (!result) return defaultMessage;
    return null;
  },
};

/**
 * Validates a form values object against a rules schema
 * @param {Record<string, any>} values - Key-value pair of form inputs
 * @param {Record<string, Array<Function>>} schema - Validation rules array per field
 * @returns {{ isValid: boolean, errors: Record<string, string> }}
 */
export const validateForm = (values = {}, schema = {}) => {
  const errors = {};

  for (const field in schema) {
    const rules = schema[field];
    const val = values[field];

    if (Array.isArray(rules)) {
      for (const rule of rules) {
        const error = typeof rule === 'function' ? rule(val, field) : null;
        if (error) {
          errors[field] = error;
          break; // Stop at first failing rule for this field
        }
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

export default {
  validators,
  validateForm,
};
