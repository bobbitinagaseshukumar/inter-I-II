import React, { useState } from 'react';
import {
  Search,
  Command,
  Bell,
  Star,
  Clock,
  Sparkles,
  UserCheck,
  UserPlus,
  CreditCard,
  Megaphone,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  Layers,
} from 'lucide-react';

import { GlobalSearchModal, CommandPalette } from '../../components/search';
import {
  NotificationCenter,
  QuickActionCard,
  QuickActionGrid,
  QuickAccessBar,
} from '../../components/navigation';
import { RecentActivityWidget } from '../../components/analytics';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../hooks';
import { useKeyboardShortcut } from '../../hooks/useKeyboardShortcut';
import { mockRecentActivities } from '../../data/mockAnalytics';

export default function SearchNavigationPreviewLab() {
  const toast = useToast();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [lastSelectedResult, setLastSelectedResult] = useState(null);
  const [lastExecutedCommand, setLastExecutedCommand] = useState(null);

  // Global Keyboard Shortcuts
  // Ctrl+K / Cmd+K -> Command Palette
  useKeyboardShortcut({
    key: 'k',
    ctrlOrCmd: true,
    onTrigger: () => setIsCommandOpen(true),
  });

  // Slash (/) -> Global Search
  useKeyboardShortcut({
    key: '/',
    onTrigger: () => setIsSearchOpen(true),
  });

  return (
    <div className="space-y-8 pb-16">
      {/* Search Modals */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectResult={(item) => {
          setLastSelectedResult(item);
          toast.success(`Selected search record: ${item.title}`, item.category);
        }}
      />

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onExecuteCommand={(cmd) => {
          setLastExecutedCommand(cmd);
          toast.info(`Executing system command: ${cmd.title}`, cmd.group);
        }}
      />

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Stage 02 — Part 05 Interaction Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Global Search, Command Shell & Navigation Interaction Lab
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Experience the keyboard-driven omnibar search, Ctrl+K command palette, interactive notification center, and quick-action launcher.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              icon={Search}
              onClick={() => setIsSearchOpen(true)}
            >
              Open Global Search (Press /)
            </Button>
            <Button
              variant="secondary"
              icon={Command}
              onClick={() => setIsCommandOpen(true)}
            >
              Open Command Shell (Ctrl+K)
            </Button>
          </div>
        </div>
      </div>

      {/* Keyboard Shortcuts Overview & Trigger Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => setIsSearchOpen(true)}
          className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs cursor-pointer hover:border-indigo-300 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <Search className="w-5 h-5 text-indigo-600" />
            <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-600">
              /
            </kbd>
          </div>
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
            Global Search Omnibar
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Search students, faculty, roll numbers, syllabus documents & notices with category filtering.
          </p>
        </div>

        <div
          onClick={() => setIsCommandOpen(true)}
          className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs cursor-pointer hover:border-indigo-300 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <Command className="w-5 h-5 text-indigo-600" />
            <div className="flex gap-1">
              <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-600">
                Ctrl
              </kbd>
              <kbd className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-600">
                K
              </kbd>
            </div>
          </div>
          <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
            Productivity Command Shell
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Jump directly to any dashboard view or administrative operation without lifting your hands.
          </p>
        </div>

        <div className="relative bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <Bell className="w-5 h-5 text-indigo-600" />
            <button
              type="button"
              onClick={() => setIsNotificationOpen(!isNotificationOpen)}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1 rounded-md"
            >
              Toggle Dropdown
            </button>
          </div>
          <h3 className="text-sm font-bold text-slate-900">Notification Center</h3>
          <p className="text-xs text-slate-500 mt-1">
            Categorized academic alerts, fee confirmations, biometric attendance dips, and exam updates.
          </p>

          {/* Inline Notification Center Popover */}
          <NotificationCenter
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
            onNotificationClick={(notif) => {
              toast.info(`Notification Clicked: ${notif.title}`);
            }}
          />
        </div>
      </div>

      {/* Quick Access Bar (Recents & Favorites) */}
      <section className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Fast Navigation Shortcuts
        </h3>
        <QuickAccessBar />
      </section>

      {/* Interactive Quick Action Launchers */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Administrative Quick Action Launcher Grid
          </h2>
          <span className="text-xs text-slate-500">1-Click administrative operations</span>
        </div>

        <QuickActionGrid>
          <QuickActionCard
            title="Mark Daily Biometric Attendance"
            description="Log daily roll numbers and verify student attendance percentages."
            icon={UserCheck}
            badge="Essential"
            onClick={() => toast.info('Initiating Attendance Marking flow...')}
          />
          <QuickActionCard
            title="Enroll New Student Application"
            description="Register 10th pass admission candidates into MPC, BiPC, or MEC."
            icon={UserPlus}
            badge="Admissions"
            onClick={() => toast.info('Opening Admission Enrollment form...')}
          />
          <QuickActionCard
            title="Record Term Fee Payment"
            description="Generate offline receipt or issue online Razorpay payment links."
            icon={CreditCard}
            badge="Finance"
            onClick={() => toast.info('Launching Fee Payment Receipt module...')}
          />
          <QuickActionCard
            title="Publish Collegiate Circular"
            description="Send urgent notices to student and parent portal dashboards."
            icon={Megaphone}
            badge="Notices"
            onClick={() => toast.info('Drafting College Circular...')}
          />
        </QuickActionGrid>
      </section>

      {/* Activity Timeline & Selection Inspection */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentActivityWidget
          activities={mockRecentActivities}
          onViewAll={() => toast.info('Navigating to full audit log')}
        />

        {/* Selected Results Feedback Box */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h4 className="text-sm font-bold text-slate-900">
                Active Interaction Inspector
              </h4>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Live State
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px] uppercase font-semibold">
                  Last Selected Search Result:
                </span>
                {lastSelectedResult ? (
                  <div className="mt-1 p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100 text-slate-800">
                    <p className="font-bold text-indigo-900">{lastSelectedResult.title}</p>
                    <p className="text-[11px] text-slate-500">{lastSelectedResult.subtitle}</p>
                    <span className="text-[10px] font-semibold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 mt-1 inline-block">
                      {lastSelectedResult.category}
                    </span>
                  </div>
                ) : (
                  <p className="text-slate-400 italic mt-0.5">
                    No search result selected yet. Press &quot;/&quot; to search.
                  </p>
                )}
              </div>

              <div>
                <span className="text-slate-400 block text-[11px] uppercase font-semibold">
                  Last Executed Command Palette Action:
                </span>
                {lastExecutedCommand ? (
                  <div className="mt-1 p-2.5 rounded-lg bg-slate-900 text-white font-mono text-[11px]">
                    <p className="text-indigo-400 font-bold">{lastExecutedCommand.title}</p>
                    <p className="text-slate-400">Target Path: {lastExecutedCommand.path || 'Action Trigger'}</p>
                  </div>
                ) : (
                  <p className="text-slate-400 italic mt-0.5">
                    No command executed yet. Press Ctrl+K to run a command.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>All keyboard triggers tested and operating smoothly.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
