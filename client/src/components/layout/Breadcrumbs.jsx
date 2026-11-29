import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

/**
 * Institutional Breadcrumb Trail
 */
export const Breadcrumbs = ({ items = [], className = '' }) => {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb navigation" className={`flex items-center text-xs text-[#627386] ${className}`}>
      <ol className="flex items-center space-x-1.5 flex-wrap">
        <li className="flex items-center">
          <Link
            to="/dashboard"
            className="hover:text-[#183B56] flex items-center transition-colors focus:outline-none"
            aria-label="Dashboard Home"
          >
            <Home className="w-3.5 h-3.5 text-[#8898AA]" />
          </Link>
        </li>

        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={index} className="flex items-center">
              <ChevronRight className="w-3 h-3 text-[#CBD5E1] mx-1 flex-shrink-0" aria-hidden="true" />
              {isLast || !item.path ? (
                <span className="font-semibold text-[#172B3A] select-none" aria-current="page">
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.path}
                  className="hover:text-[#183B56] transition-colors focus:outline-none focus-visible:underline"
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
