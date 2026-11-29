/**
 * Client Password Policy Validator & Strength Calculator
 * Strict Enterprise Rules:
 * 1. Min 8 characters
 * 2. At least one uppercase letter (A-Z)
 * 3. At least one lowercase letter (a-z)
 * 4. At least one digit (0-9)
 * 5. At least one special character
 */

export const validatePassword = (password = '') => {
  const minLength = password.length >= 8;
  const uppercase = /[A-Z]/.test(password);
  const lowercase = /[a-z]/.test(password);
  const number = /[0-9]/.test(password);
  const specialCharacter = /[^A-Za-z0-9]/.test(password);

  const isValid = minLength && uppercase && lowercase && number && specialCharacter;

  return {
    isValid,
    minLength,
    uppercase,
    lowercase,
    number,
    specialCharacter,
  };
};

export const calculatePasswordStrength = (password = '') => {
  if (!password) return { score: 0, label: 'None', color: 'gray' };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { score: 1, label: 'Weak', color: 'red' };
  if (score <= 4) return { score: 2, label: 'Fair', color: 'amber' };
  if (score === 5) return { score: 3, label: 'Strong', color: 'blue' };
  return { score: 4, label: 'Very Strong', color: 'emerald' };
};

export default {
  validatePassword,
  calculatePasswordStrength,
};
