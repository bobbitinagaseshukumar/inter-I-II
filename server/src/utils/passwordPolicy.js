/**
 * Strict Password Policy & Validation Utility
 * Enforces enterprise cybersecurity standards:
 * - At least 8 characters
 * - At least 1 uppercase letter (A-Z)
 * - At least 1 lowercase letter (a-z)
 * - At least 1 number (0-9)
 * - At least 1 special character (!@#$%^&*...)
 */

export const PASSWORD_RULES = {
  minLength: 8,
  uppercase: /[A-Z]/,
  lowercase: /[a-z]/,
  number: /[0-9]/,
  specialCharacter: /[^A-Za-z0-9]/,
};

export const validatePassword = (password) => {
  if (typeof password !== 'string') {
    return {
      isValid: false,
      minLength: false,
      uppercase: false,
      lowercase: false,
      number: false,
      specialCharacter: false,
      errors: ['Password must be a valid string'],
    };
  }

  const minLength = password.length >= PASSWORD_RULES.minLength;
  const uppercase = PASSWORD_RULES.uppercase.test(password);
  const lowercase = PASSWORD_RULES.lowercase.test(password);
  const number = PASSWORD_RULES.number.test(password);
  const specialCharacter = PASSWORD_RULES.specialCharacter.test(password);

  const errors = [];
  if (!minLength) errors.push('Password must be at least 8 characters in length.');
  if (!uppercase) errors.push('Password must contain at least one uppercase letter (A-Z).');
  if (!lowercase) errors.push('Password must contain at least one lowercase letter (a-z).');
  if (!number) errors.push('Password must contain at least one number (0-9).');
  if (!specialCharacter) errors.push('Password must contain at least one special character (!@#$%^&*...).');

  const isValid = minLength && uppercase && lowercase && number && specialCharacter;

  return {
    isValid,
    minLength,
    uppercase,
    lowercase,
    number,
    specialCharacter,
    errors,
  };
};

export const calculatePasswordStrength = (password) => {
  if (!password) return { score: 0, label: 'None', color: 'gray' };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (PASSWORD_RULES.uppercase.test(password)) score += 1;
  if (PASSWORD_RULES.lowercase.test(password)) score += 1;
  if (PASSWORD_RULES.number.test(password)) score += 1;
  if (PASSWORD_RULES.specialCharacter.test(password)) score += 1;

  if (score <= 2) return { score: 1, label: 'Weak', color: 'red' };
  if (score <= 4) return { score: 2, label: 'Fair', color: 'amber' };
  if (score === 5) return { score: 3, label: 'Strong', color: 'blue' };
  return { score: 4, label: 'Very Strong', color: 'emerald' };
};

export default {
  PASSWORD_RULES,
  validatePassword,
  calculatePasswordStrength,
};
