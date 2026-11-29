import React from 'react';

export const FormLabel = ({
  htmlFor,
  required = false,
  children,
  className = '',
  ...props
}) => (
  <label
    htmlFor={htmlFor}
    className={`block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider ${className}`}
    {...props}
  >
    {children}
    {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
  </label>
);

export const HelperText = ({
  id,
  error = false,
  children,
  className = '',
  ...props
}) => (
  <p
    id={id}
    className={`mt-1 text-xs ${error ? 'text-[#C84C4C] font-medium' : 'text-[#627386]'} ${className}`}
    role={error ? 'alert' : undefined}
    {...props}
  >
    {children}
  </p>
);

export default FormLabel;
