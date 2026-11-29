import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../Button/Button';
import { IconButton } from '../Button/IconButton';

/**
 * Accessible Data Table Pagination Component
 */
export const Pagination = ({
  currentPage = 1,
  totalPages = 1,
  totalItems,
  pageSize = 10,
  onPageChange,
  className = '',
}) => {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems || currentPage * pageSize);

  // Generate page numbers
  const pages = [];
  const maxButtons = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxButtons / 2));
  let endPage = Math.min(totalPages, startPage + maxButtons - 1);

  if (endPage - startPage + 1 < maxButtons) {
    startPage = Math.max(1, endPage - maxButtons + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white border-t border-[#E1E7EC] ${className}`}>
      {totalItems !== undefined && (
        <p className="text-xs text-[#627386]">
          Showing <span className="font-semibold text-[#172B3A]">{startItem}</span> to{' '}
          <span className="font-semibold text-[#172B3A]">{endItem}</span> of{' '}
          <span className="font-semibold text-[#172B3A]">{totalItems}</span> results
        </p>
      )}

      <div className="flex items-center gap-1.5">
        <IconButton
          icon={ChevronLeft}
          size="sm"
          variant="secondary"
          ariaLabel="Previous page"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        />

        <div className="hidden sm:flex items-center gap-1">
          {startPage > 1 && (
            <>
              <Button
                size="xs"
                variant={currentPage === 1 ? 'primary' : 'secondary'}
                onClick={() => onPageChange(1)}
              >
                1
              </Button>
              {startPage > 2 && <span className="text-xs text-[#8898AA] px-1">...</span>}
            </>
          )}

          {pages.map((p) => (
            <Button
              key={p}
              size="xs"
              variant={p === currentPage ? 'primary' : 'secondary'}
              onClick={() => onPageChange(p)}
            >
              {p}
            </Button>
          ))}

          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && <span className="text-xs text-[#8898AA] px-1">...</span>}
              <Button
                size="xs"
                variant={currentPage === totalPages ? 'primary' : 'secondary'}
                onClick={() => onPageChange(totalPages)}
              >
                {totalPages}
              </Button>
            </>
          )}
        </div>

        {/* Mobile current page indicator */}
        <span className="sm:hidden text-xs font-semibold text-[#172B3A] px-2">
          Page {currentPage} of {totalPages}
        </span>

        <IconButton
          icon={ChevronRight}
          size="sm"
          variant="secondary"
          ariaLabel="Next page"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        />
      </div>
    </div>
  );
};

export default Pagination;
