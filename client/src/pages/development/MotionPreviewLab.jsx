import React, { useState } from 'react';
import {
  Sparkles,
  Zap,
  Layers,
  ArrowRight,
  CheckCircle2,
  Bell,
  Play,
  RotateCcw,
  Sliders,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';

import { PageTransition } from '../../components/common/PageTransition';
import {
  TableSkeleton,
  ChartSkeleton,
  CardSkeleton,
} from '../../components/ui/Feedback/AcademicSkeleton';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { useToast } from '../../hooks';

export default function MotionPreviewLab() {
  const toast = useToast();

  const [reducedMotionSim, setReducedMotionSim] = useState(false);
  const [showModalSim, setShowModalSim] = useState(false);
  const [showSkeletonSim, setShowSkeletonSim] = useState(false);
  const [interactiveCounter, setInteractiveCounter] = useState(0);

  return (
    <PageTransition className="space-y-8 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Stage 02 — Part 07 Visual Motion Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              UI Animations, Transitions & Premium Polish Lab
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Explore subtle micro-interactions, springless transitions, realistic academic skeleton placeholders, and strict prefers-reduced-motion compliance.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReducedMotionSim(!reducedMotionSim)}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                reducedMotionSim
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{reducedMotionSim ? 'Reduced Motion Active' : 'Normal Motion'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className={reducedMotionSim ? 'motion-reduce' : ''}>
        {/* Section 1: Button Micro-Interactions */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-indigo-600" />
              <span>1. Button Tactile States & Active Physics</span>
            </h2>
            <span className="text-[11px] text-slate-400">GPU transform scale(0.98)</span>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200/90 shadow-xs flex flex-wrap items-center gap-4">
            <Button
              variant="primary"
              className="motion-pressable"
              onClick={() => {
                setInteractiveCounter((c) => c + 1);
                toast.success('Primary button pressed with tactile feedback');
              }}
            >
              Tactile Primary ({interactiveCounter})
            </Button>
            <Button
              variant="secondary"
              className="motion-pressable"
              onClick={() => toast.info('Secondary button interaction logged')}
            >
              Subtle Secondary
            </Button>
            <Button
              variant="success"
              className="motion-pressable"
              onClick={() => toast.success('Approved successfully')}
            >
              Success Action
            </Button>
            <Button
              variant="danger"
              className="motion-pressable"
              onClick={() => toast.error('Destructive intent triggered')}
            >
              Destructive
            </Button>
            <Button
              loading
              variant="primary"
            >
              Loading State
            </Button>
          </div>
        </section>

        {/* Section 2: Interactive Elevation Cards */}
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>2. Interactive Card Hover Physics</span>
            </h2>
            <span className="text-[11px] text-slate-400">translateY(-2px) & shadow-lg</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 motion-card-interactive cursor-pointer group">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center mb-3 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Student Enrollment Card
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Hover over this card to preview the elevation transition and border color adjustment.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 motion-card-interactive cursor-pointer group">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Sparkles className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                Biometric Roll Audit
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Subtle transition physics optimized to prevent layout shifts or GPU memory leaks.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 motion-card-interactive cursor-pointer group">
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                <Bell className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                Notice Board Updates
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Complies with WCAG 2.1 AA motion guidelines with immediate hover settlement.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3: Shimmering Academic Skeleton Loaders */}
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3. Shimmering Academic Skeleton Placeholders
            </h2>
            <button
              type="button"
              onClick={() => setShowSkeletonSim(!showSkeletonSim)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              {showSkeletonSim ? 'Hide Shimmers' : 'Toggle Live Skeletons'}
            </button>
          </div>

          {showSkeletonSim ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <TableSkeleton rows={4} cols={4} />
              <ChartSkeleton height={200} />
            </div>
          ) : (
            <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
              Click &quot;Toggle Live Skeletons&quot; above to preview realistic table and chart placeholders.
            </div>
          )}
        </section>

        {/* Section 4: Modal Scale Pop Animation */}
        <section className="space-y-3 pt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            4. Overlay & Popover Transitions
          </h2>
          <div className="bg-white p-6 rounded-xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Modal Entrance & Backdrop Polish
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Tests cubic-bezier decelerate scale pop and backdrop blur transition.
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => setShowModalSim(true)}
            >
              Trigger Modal Animation
            </Button>
          </div>

          {showModalSim && (
            <div
              className="fixed inset-0 z-[1500] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
              onClick={() => setShowModalSim(false)}
            >
              <div
                className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl motion-pop-in space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 text-indigo-600 font-bold text-base">
                  <Sparkles className="w-5 h-5" />
                  <span>Smooth Modal Entrance</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Notice how the modal pops into position with 150ms deceleration without jarring scale jumps or layout stuttering.
                </p>
                <div className="flex justify-end pt-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setShowModalSim(false)}
                  >
                    Close Demo Modal
                  </Button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
