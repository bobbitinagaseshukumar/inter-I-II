import React from 'react';

export const PageTitle = ({ as: Tag = 'h1', children, className = '', ...props }) => (
  <Tag className={`text-xl sm:text-2xl font-bold text-[#172B3A] tracking-tight ${className}`} {...props}>
    {children}
  </Tag>
);

export const PageDescription = ({ children, className = '', ...props }) => (
  <p className={`mt-1 text-sm text-[#627386] max-w-3xl leading-relaxed ${className}`} {...props}>
    {children}
  </p>
);

export const PageActions = ({ children, className = '', ...props }) => (
  <div className={`flex items-center gap-2.5 flex-wrap ${className}`} {...props}>
    {children}
  </div>
);

export default PageTitle;
