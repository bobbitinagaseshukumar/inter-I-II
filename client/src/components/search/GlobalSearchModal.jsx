import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  User,
  GraduationCap,
  Users,
  BookOpen,
  Bell,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { mockSearchEntities } from '../../data/mockSearchData';

/**
 * Universal Global Search Modal & Overlay
 * Features:
 * - Real-time filtering across Students, Faculty, Parents, Academics, and Announcements
 * - Arrow-key navigation (Up / Down) with auto-scroll and Enter-key selection
 * - Category filter chips
 * - Recent searches history with local persistence foundation
 * - Escape key dismissal and click-outside handling
 */
export const GlobalSearchModal = ({
  isOpen = false,
  onClose,
  onSelectResult,
  placeholder = 'Search students, faculty, roll numbers, subjects, notices...',
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState([
    'Aarav Sharma',
    'Physics practical',
    'MPC pass percentage',
  ]);

  const inputRef = useRef(null);
  const resultsContainerRef = useRef(null);

  // Focus input automatically when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      setSelectedIndex(0);
    } else {
      setQuery('');
      setSelectedCategory('all');
    }
  }, [isOpen]);

  // Filter categories
  const categories = [
    { id: 'all', label: 'All Categories' },
    { id: 'student', label: 'Students' },
    { id: 'faculty', label: 'Faculty' },
    { id: 'parent', label: 'Parents' },
    { id: 'academic', label: 'Academics' },
    { id: 'announcement', label: 'Announcements' },
  ];

  // Compute filtered search results
  const filteredResults = mockSearchEntities.filter((item) => {
    const matchesCategory =
      selectedCategory === 'all' || item.type === selectedCategory;
    if (!matchesCategory) return false;

    if (!query.trim()) return true;

    const q = query.toLowerCase().trim();
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  // Handle keyboard navigation inside search overlay
  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose?.();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < filteredResults.length - 1 ? prev + 1 : 0
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredResults.length - 1
      );
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredResults[selectedIndex]) {
        handleSelect(filteredResults[selectedIndex]);
      }
    }
  };

  const handleSelect = (item) => {
    if (!recentSearches.includes(item.title)) {
      setRecentSearches((prev) => [item.title, ...prev.slice(0, 4)]);
    }
    onSelectResult?.(item);
    onClose?.();
  };

  const getItemIcon = (type) => {
    switch (type) {
      case 'student':
        return GraduationCap;
      case 'faculty':
        return User;
      case 'parent':
        return Users;
      case 'academic':
        return BookOpen;
      case 'announcement':
        return Bell;
      default:
        return Sparkles;
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="Global College Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95 duration-150"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-4 py-3.5 border-b border-slate-200 gap-3 bg-white">
          <Search className="w-5 h-5 text-indigo-600 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={placeholder}
            className="w-full text-sm sm:text-base text-slate-800 placeholder-slate-400 bg-transparent border-none focus:outline-none"
            aria-autocomplete="list"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              aria-label="Clear search input"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1.5 text-slate-400 font-mono text-[10px] pl-2 border-l border-slate-200">
            <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
              ESC
            </kbd>
            <span>to close</span>
          </div>
        </div>

        {/* Category Filters Bar */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-slate-50 border-b border-slate-200/80 overflow-x-auto text-xs no-scrollbar">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSelectedIndex(0);
                }}
                className={`px-2.5 py-1 rounded-full font-medium whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                    : 'bg-white text-slate-600 hover:bg-slate-200/70 border border-slate-200/70'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Results Container */}
        <div
          ref={resultsContainerRef}
          className="flex-1 overflow-y-auto p-2 space-y-1 divide-y divide-slate-100"
        >
          {/* Recent searches hint if query is empty */}
          {!query.trim() && recentSearches.length > 0 && selectedCategory === 'all' && (
            <div className="p-3 pb-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-2">
                <Clock className="w-3.5 h-3.5" />
                <span>Recent Searches</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term, i) => (
                  <button
                    key={`rec-${i}`}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md transition"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results List */}
          {filteredResults.length > 0 ? (
            filteredResults.map((item, index) => {
              const isSelected = index === selectedIndex;
              const Icon = getItemIcon(item.type);

              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-indigo-50/80 text-indigo-950 font-medium'
                      : 'hover:bg-slate-50 text-slate-800'
                  }`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate text-slate-900">
                          {item.title}
                        </span>
                        {item.badge && (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <span className="text-[10px] uppercase font-semibold text-slate-400">
                      {item.category}
                    </span>
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-indigo-600 translate-x-0.5'
                          : 'text-transparent'
                      }`}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 px-4">
              <Search className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-800">
                No matching academic records found
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                No records matching &quot;{query}&quot; in the {selectedCategory} category. Try broadening your terms or clear the filter.
              </p>
            </div>
          )}
        </div>

        {/* Footer / Shortcut Navigation Guide */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 font-sans">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-2xs font-mono">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-2xs font-mono">
                ↓
              </kbd>
              <span>navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-2xs font-mono">
                ↵
              </kbd>
              <span>select</span>
            </span>
          </div>
          <span>Showing {filteredResults.length} records</span>
        </div>
      </div>
    </div>
  );
};
