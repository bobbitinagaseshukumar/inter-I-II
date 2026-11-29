import React, { useState, useMemo } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from './Table';
import { Pagination } from './Pagination';
import { Spinner } from '../Feedback/Spinner';
import { EmptyState } from '../../common/EmptyState/EmptyState';

/**
 * Enterprise Data Table Component
 * Supports declarative columns, sortable headers, row selection, pagination, loading & empty states.
 */
export const DataTable = ({
  columns = [],
  data = [],
  rowKey = 'id',
  selectable = false,
  selectedRows = [],
  onSelectionChange,
  loading = false,
  emptyMessage = 'No records found in this view.',
  pageSize = 10,
  initialSortColumn,
  initialSortDirection = 'asc',
  className = '',
}) => {
  const [sortColumn, setSortColumn] = useState(initialSortColumn || null);
  const [sortDirection, setSortDirection] = useState(initialSortDirection);
  const [currentPage, setCurrentPage] = useState(1);
  const [internalSelected, setInternalSelected] = useState(selectedRows);

  const activeSelected = onSelectionChange ? selectedRows : internalSelected;

  const handleSort = (columnKey) => {
    if (sortColumn === columnKey) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortColumn(null);
        setSortDirection('asc');
      }
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  // Sort & Paginate data
  const sortedData = useMemo(() => {
    if (!sortColumn) return data;
    return [...data].sort((a, b) => {
      const valA = a[sortColumn];
      const valB = b[sortColumn];
      if (valA === valB) return 0;
      if (valA === null || valA === undefined) return 1;
      if (valB === null || valB === undefined) return -1;
      const compare = String(valA).localeCompare(String(valB), undefined, { numeric: true });
      return sortDirection === 'asc' ? compare : -compare;
    });
  }, [data, sortColumn, sortDirection]);

  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Selection handlers
  const handleSelectAll = (e) => {
    const isChecked = e.target.checked;
    let next = [];
    if (isChecked) {
      next = paginatedData.map((row) => row[rowKey]);
    }
    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  };

  const handleSelectRow = (id, e) => {
    e.stopPropagation();
    let next;
    if (activeSelected.includes(id)) {
      next = activeSelected.filter((item) => item !== id);
    } else {
      next = [...activeSelected, id];
    }
    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  };

  const isAllSelected = paginatedData.length > 0 && paginatedData.every((row) => activeSelected.includes(row[rowKey]));

  return (
    <div className={`w-full rounded-lg border border-[#E1E7EC] bg-white shadow-xs overflow-hidden ${className}`}>
      {/* Scroll indicator banner for mobile devices */}
      <div className="sm:hidden px-3 py-1 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-2xs text-slate-400 select-none">
        <span>Scroll horizontally to view all columns</span>
        <span>→</span>
      </div>
      <div className="overflow-x-auto -webkit-overflow-scrolling-touch scrollbar-thin">
        <table className="w-full min-w-[540px] sm:min-w-full text-left text-sm border-collapse">
          <TableHeader>
            <TableRow>
              {selectable && (
                <th className="w-10 px-4 py-3 select-none">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={isAllSelected}
                    onChange={handleSelectAll}
                    disabled={loading || paginatedData.length === 0}
                    className="w-4 h-4 rounded border-[#E1E7EC] text-[#183B56] focus:ring-[#183B56] cursor-pointer"
                  />
                </th>
              )}

              {columns.map((col, idx) => (
                <TableHead
                  key={col.accessor || idx}
                  sortable={col.sortable}
                  sortDirection={sortColumn === col.accessor ? sortDirection : null}
                  onSort={() => col.sortable && handleSort(col.accessor)}
                  className={`
                    ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}
                    ${col.className || ''}
                  `}
                >
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length + (selectable ? 1 : 0)} className="py-12 text-center text-[#627386]">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Spinner size="md" color="primary" />
                    <span className="text-xs">Loading records...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : paginatedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + (selectable ? 1 : 0)} className="py-8 text-center">
                  <p className="text-xs text-[#8898AA]">{emptyMessage}</p>
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((row, rowIdx) => {
                const id = row[rowKey] || rowIdx;
                const isSelected = activeSelected.includes(id);

                return (
                  <TableRow
                    key={id}
                    isSelected={isSelected}
                    isInteractive
                    onClick={(e) => selectable && handleSelectRow(id, e)}
                  >
                    {selectable && (
                      <TableCell className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={(e) => handleSelectRow(id, e)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 rounded border-[#E1E7EC] text-[#183B56] focus:ring-[#183B56] cursor-pointer"
                        />
                      </TableCell>
                    )}

                    {columns.map((col, colIdx) => (
                      <TableCell
                        key={col.accessor || colIdx}
                        className={`
                          ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}
                          ${col.className || ''}
                        `}
                      >
                        {col.cell ? col.cell(row) : row[col.accessor]}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </table>
      </div>

      {sortedData.length > pageSize && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={sortedData.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  );
};

export default DataTable;
