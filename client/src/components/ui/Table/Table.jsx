import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

/**
 * Premium Educational Data Table
 */
export const Table = ({ children, className = '', ...props }) => (
  <div className="w-full overflow-x-auto rounded-lg border border-[#E1E7EC] shadow-xs bg-white">
    <table className={`w-full text-left text-sm border-collapse ${className}`} {...props}>
      {children}
    </table>
  </div>
);

export const TableHeader = ({ children, className = '', ...props }) => (
  <thead className={`bg-[#F0F3F6] border-b border-[#E1E7EC] ${className}`} {...props}>
    {children}
  </thead>
);

export const TableBody = ({ children, className = '', ...props }) => (
  <tbody className={`divide-y divide-[#EEF2F6] ${className}`} {...props}>
    {children}
  </tbody>
);

export const TableRow = ({
  children,
  isInteractive = false,
  isSelected = false,
  className = '',
  onClick,
  ...props
}) => (
  <tr
    onClick={onClick}
    className={`
      transition-colors duration-100
      ${isSelected ? 'bg-[#EEF5FA]' : 'hover:bg-[#F8FAFC]'}
      ${isInteractive ? 'cursor-pointer' : ''}
      ${className}
    `}
    {...props}
  >
    {children}
  </tr>
);

export const TableHead = ({
  children,
  sortable = false,
  sortDirection, // 'asc' | 'desc' | null
  onSort,
  className = '',
  ...props
}) => (
  <th
    className={`
      px-4 py-3 text-2xs font-semibold uppercase tracking-wider text-[#627386] select-none
      ${sortable ? 'cursor-pointer hover:text-[#172B3A]' : ''}
      ${className}
    `}
    onClick={sortable ? onSort : undefined}
    {...props}
  >
    <div className="flex items-center gap-1.5">
      <span>{children}</span>
      {sortable && (
        <span className="text-[#8898AA]">
          {sortDirection === 'asc' ? (
            <ArrowUp className="w-3.5 h-3.5 text-[#183B56]" />
          ) : sortDirection === 'desc' ? (
            <ArrowDown className="w-3.5 h-3.5 text-[#183B56]" />
          ) : (
            <ArrowUpDown className="w-3.5 h-3.5" />
          )}
        </span>
      )}
    </div>
  </th>
);

export const TableCell = ({ children, className = '', ...props }) => (
  <td className={`px-4 py-3 text-sm text-[#172B3A] align-middle ${className}`} {...props}>
    {children}
  </td>
);

export default Table;
