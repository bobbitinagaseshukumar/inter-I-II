import { useState, useCallback } from 'react';
import { validateForm } from '../utils/validation';

/**
 * Reusable Form Validation Hook
 * Provides state, touch tracking, onBlur/onChange validation, and submit validation
 */
export const useFormValidation = (initialValues = {}, validationSchema = {}) => {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const handleChange = useCallback((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear error dynamically if field was previously touched
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }, [errors]);

  const handleBlur = useCallback((name) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    if (validationSchema[name]) {
      const fieldValidation = validateForm({ [name]: values[name] }, { [name]: validationSchema[name] });
      if (fieldValidation.errors[name]) {
        setErrors((prev) => ({ ...prev, [name]: fieldValidation.errors[name] }));
      }
    }
  }, [values, validationSchema]);

  const validateAll = useCallback(() => {
    const result = validateForm(values, validationSchema);
    setErrors(result.errors);
    // Mark all schema fields as touched
    const allTouched = Object.keys(validationSchema).reduce((acc, key) => {
      acc[key] = true;
      return acc;
    }, {});
    setTouched(allTouched);
    return result.isValid;
  }, [values, validationSchema]);

  const resetForm = useCallback((newValues = initialValues) => {
    setValues(newValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  const setFieldError = useCallback((name, message) => {
    setErrors((prev) => ({ ...prev, [name]: message }));
  }, []);

  return {
    values,
    errors,
    touched,
    handleChange,
    handleBlur,
    validateAll,
    resetForm,
    setValues,
    setFieldError,
    isValid: Object.keys(errors).length === 0,
  };
};

export default useFormValidation;
