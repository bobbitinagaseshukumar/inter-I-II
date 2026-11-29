import React from 'react';

/**
 * Accessible Institutional Tabs Component
 */
export const Tabs = ({
  tabs = [],
  activeTab,
  onChange,
  variant = 'line',
  size = 'md',
  className = '',
}) => {
  const sizes = {
    sm: 'text-xs py-1.5 px-3',
    md: 'text-sm py-2 px-4',
  };

  if (variant === 'pills') {
    return (
      <div
        role="tablist"
        className={`inline-flex p-1 bg-[#F0F3F6] rounded-lg border border-[#E1E7EC] ${className}`}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => onChange(tab.id)}
              className={`
                flex items-center gap-2 rounded-md font-medium transition-all duration-150 select-none
                ${sizes[size] || sizes.md}
                ${isActive ? 'bg-white text-[#183B56] shadow-xs' : 'text-[#627386] hover:text-[#172B3A]'}
                ${tab.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`text-2xs px-1.5 py-0.5 rounded-full ${
                  isActive ? 'bg-[#EEF5FA] text-[#183B56]' : 'bg-[#E1E7EC] text-[#627386]'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex items-center border-b border-[#E1E7EC] gap-6 overflow-x-auto ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={`
              flex items-center gap-2 font-medium border-b-2 -mb-[1px] transition-all duration-150 select-none whitespace-nowrap
              ${sizes[size] || sizes.md}
              ${isActive
                ? 'border-[#183B56] text-[#183B56] font-semibold'
                : 'border-transparent text-[#627386] hover:text-[#172B3A] hover:border-[#CBD5E1]'
              }
              ${tab.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
            `}
          >
            {Icon && <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`text-2xs px-1.5 py-0.5 rounded-full ${
                isActive ? 'bg-[#EEF5FA] text-[#183B56]' : 'bg-[#F0F3F6] text-[#627386]'
              }`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default Tabs;
