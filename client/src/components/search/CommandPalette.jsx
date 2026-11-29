import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Terminal,
  Search,
  ArrowRight,
  Home,
  LayoutDashboard,
  Layers,
  BarChart2,
  Layout,
  Palette,
  LogIn,
  UserCheck,
  UserPlus,
  Megaphone,
  CreditCard,
  FileText,
} from 'lucide-react';
import { mockCommandPaletteActions } from '../../data/mockSearchData';

/**
 * Modern Command Palette (Ctrl+K / Cmd+K)
 * Allows lightning-fast keyboard navigation across routes, layouts, and administrative triggers.
 */
export const CommandPalette = ({
  isOpen = false,
  onClose,
  onExecuteCommand,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const iconMap = {
    Home,
    LayoutDashboard,
    Layers,
    BarChart2,
    Layout,
    Palette,
    LogIn,
    UserCheck,
    UserPlus,
    Megaphone,
    CreditCard,
    FileText,
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const filteredCommands = mockCommandPaletteActions.filter((cmd) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase().trim();
    return (
      cmd.title.toLowerCase().includes(q) ||
      cmd.group.toLowerCase().includes(q) ||
      cmd.shortcut.toLowerCase().includes(q)
    );
  });

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose?.();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < filteredCommands.length - 1 ? prev + 1 : 0
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredCommands.length - 1
      );
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCommands[selectedIndex]) {
        executeCommand(filteredCommands[selectedIndex]);
      }
    }
  };

  const executeCommand = (cmd) => {
    onExecuteCommand?.(cmd);
    if (cmd.path) {
      navigate(cmd.path);
    }
    onClose?.();
  };

  // Group commands by their group property
  const grouped = filteredCommands.reduce((acc, cmd) => {
    if (!acc[cmd.group]) acc[cmd.group] = [];
    acc[cmd.group].push(cmd);
    return acc;
  }, {});

  if (!isOpen) return null;

  let flatIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-start justify-center pt-20 px-4 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="w-full max-w-xl bg-slate-900 text-white rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[75vh] animate-in fade-in zoom-in-95 duration-150"
        onKeyDown={handleKeyDown}
      >
        {/* Command Search Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-800 gap-3 bg-slate-950">
          <Terminal className="w-5 h-5 text-indigo-400 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command or jump to page..."
            className="w-full text-sm sm:text-base text-white placeholder-slate-500 bg-transparent border-none focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 text-2xs font-mono">
            ESC
          </kbd>
        </div>

        {/* Command List grouped */}
        <div className="flex-1 overflow-y-auto p-2 space-y-3">
          {Object.keys(grouped).length > 0 ? (
            Object.entries(grouped).map(([groupName, items]) => (
              <div key={groupName} className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 block">
                  {groupName}
                </span>

                {items.map((cmd) => {
                  flatIndex++;
                  const isSelected = flatIndex === selectedIndex;
                  const Icon = iconMap[cmd.iconName] || Terminal;
                  const thisIndex = flatIndex;

                  return (
                    <div
                      key={cmd.id}
                      onClick={() => executeCommand(cmd)}
                      onMouseEnter={() => setSelectedIndex(thisIndex)}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer text-xs transition-colors ${
                        isSelected
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'hover:bg-slate-800 text-slate-300'
                      }`}
                      role="option"
                      aria-selected={isSelected}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-slate-400 group-hover:text-white" />
                        <span>{cmd.title}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {cmd.shortcut && (
                          <kbd
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                              isSelected
                                ? 'bg-indigo-700 border-indigo-500 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-400'
                            }`}
                          >
                            {cmd.shortcut}
                          </kbd>
                        )}
                        <ArrowRight
                          className={`w-3.5 h-3.5 ${
                            isSelected ? 'text-white' : 'text-transparent'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-slate-500 text-xs">
              No matching system commands found.
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400 font-mono">
          <span>Navigate with ↑ ↓ • Press ↵ to run</span>
          <span>College Control Shell</span>
        </div>
      </div>
    </div>
  );
};
