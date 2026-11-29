import React from 'react';

/**
 * Standard Institutional Key-Value Metadata List
 */
export const KeyValueList = ({ items = [], columns = 2, className = '' }) => {
  const colClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  };

  return (
    <dl className={`grid ${colClasses[columns] || colClasses[2]} gap-x-6 gap-y-3 text-xs ${className}`}>
      {items.map((item, idx) => (
        <div key={idx} className="flex flex-col py-1 border-b border-[#EEF2F6]">
          <dt className="text-2xs font-semibold uppercase tracking-wider text-[#8898AA]">
            {item.key}
          </dt>
          <dd className="mt-0.5 font-medium text-[#172B3A] text-sm">
            {item.value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default KeyValueList;
