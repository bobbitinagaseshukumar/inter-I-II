import React from 'react';
import { MoreVertical } from 'lucide-react';
import { Dropdown, DropdownItem, DropdownDivider } from './Dropdown';
import { IconButton } from '../Button/IconButton';

/**
 * Standard Row / Entity Action Menu (Three-dot Menu)
 */
export const ActionMenu = ({
  actions = [], // Array of { label, icon, onClick, destructive, disabled, divider }
  align = 'right',
  ariaLabel = 'Open record actions menu',
  className = '',
}) => {
  return (
    <Dropdown
      align={align}
      className={className}
      trigger={
        <IconButton
          icon={MoreVertical}
          size="sm"
          variant="ghost"
          ariaLabel={ariaLabel}
          className="text-[#8898AA] hover:text-[#172B3A]"
        />
      }
    >
      {({ close }) => (
        <div className="py-1">
          {actions.map((act, idx) => {
            if (act.divider) {
              return <DropdownDivider key={idx} />;
            }
            return (
              <DropdownItem
                key={idx}
                icon={act.icon}
                disabled={act.disabled}
                destructive={act.destructive}
                onClick={(e) => {
                  close();
                  act.onClick?.(e);
                }}
              >
                {act.label}
              </DropdownItem>
            );
          })}
        </div>
      )}
    </Dropdown>
  );
};

export default ActionMenu;
