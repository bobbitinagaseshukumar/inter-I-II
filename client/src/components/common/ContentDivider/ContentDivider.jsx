import React from 'react';
import { Divider } from '../../ui/Divider/Divider';

/**
 * Reusable Content Divider for layout separation
 */
export const ContentDivider = ({ label, className = '' }) => (
  <Divider label={label} className={`my-6 ${className}`} />
);

export default ContentDivider;
