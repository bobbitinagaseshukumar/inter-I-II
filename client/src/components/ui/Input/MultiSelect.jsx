import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, X, Check } from 'lucide-react';
import { Badge } from '../Badge/Badge';

/**
 * Institutional Multi-Select Dropdown with Tag Chips
 */
export const MultiSelect = ({
  id,
  name,
  label,
  options = [],
  value = [],
  defaultValue = [],
  placeholder = 'Select items...',
  disabled = false,
  required = false,
  error,
  helperText,
  onChange,
  className = '',
}) => {
  const [selected, setSelected] = useState(value || defaultValue || []);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  const selectId = id || name || `multiselect-${Math.random().toString(36).substr(2, 7)}`;

  // Handle outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  const toggleOption = (val) => {
    const next = selected.includes(val)
      ? selected.filter((item) => item !== val)
      : [...selected, val];

    setSelected(next);
    onChange?.(next);
  };

  const removeTag = (val, e) => {
    e.stopPropagation();
    const next = selected.filter((item) => item !== val);
    setSelected(next);
    onChange?.(next);
  };

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div ref={containerRef} className={`w-full text-left relative ${className}`}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider"
        >
          {label}
          {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      {/* Control Surface */}
      <div
        id={selectId}
        tabIndex={disabled ? -1 : 0}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`
          min-h-[40px] p-1.5 rounded-md border font-sans text-sm flex items-center justify-between flex-wrap gap-1.5 transition-colors cursor-pointer
          bg-white shadow-xs
          ${disabled ? 'bg-[#F0F3F6] cursor-not-allowed opacity-60' : 'hover:border-[#CBD5E1]'}
          ${isOpen ? 'border-[#183B56] ring-2 ring-[#EEF5FA]' : 'border-[#E1E7EC]'}
          ${error ? 'border-[#C84C4C]' : ''}
        `}
      >
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          {selected.length === 0 ? (
            <span className="text-[#8898AA] text-xs px-2 select-none">{placeholder}</span>
          ) : (
            selected.map((val) => {
              const matched = options.find((opt) => opt.value === val);
              const optLabel = matched ? matched.label : val;
              return (
                <span
                  key={val}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EEF5FA] text-[#183B56] text-xs font-medium border border-[#DCEAF3]"
                >
                  <span>{optLabel}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={(e) => removeTag(val, e)}
                      className="hover:text-[#C84C4C] focus:outline-none"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })
          )}
        </div>

        <div className="flex items-center pr-2 text-[#8898AA]">
          <ChevronDown className="w-4 h-4" />
        </div>
      </div>

      {/* Dropdown Options Menu */}
      {isOpen && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-[1000] mt-1 w-full bg-white rounded-lg border border-[#E1E7EC] shadow-lg max-h-60 overflow-y-auto p-1 text-xs animate-in fade-in zoom-in-95 duration-100"
        >
          {options.length > 5 && (
            <div className="p-1 border-b border-[#EEF2F6] mb-1">
              <input
                type="text"
                placeholder="Search choices..."
                value={search}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-2.5 py-1 text-xs rounded border border-[#E1E7EC] focus:outline-none focus:border-[#183B56]"
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div className="p-3 text-center text-[#8898AA]">No options found</div>
          ) : (
            filteredOptions.map((opt) => {
              const isChecked = selected.includes(opt.value);
              return (
                <div
                  key={opt.value}
                  role="option"
                  aria-selected={isChecked}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleOption(opt.value);
                  }}
                  className={`
                    flex items-center justify-between px-3 py-2 rounded-md cursor-pointer transition-colors
                    ${isChecked ? 'bg-[#EEF5FA] text-[#183B56] font-semibold' : 'text-[#172B3A] hover:bg-[#F0F3F6]'}
                  `}
                >
                  <span>{opt.label}</span>
                  {isChecked && <Check className="w-3.5 h-3.5 text-[#183B56]" />}
                </div>
              );
            })
          )}
        </div>
      )}

      {error ? (
        <p className="mt-1 text-xs text-[#C84C4C] font-medium" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-[#627386]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export default MultiSelect;
