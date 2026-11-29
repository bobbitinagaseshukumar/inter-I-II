import React, { useState } from 'react';
import {
  Smartphone,
  Tablet,
  Laptop,
  Monitor,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Sparkles,
  Maximize2,
  Sliders,
  Grid,
  FileText,
  Search,
} from 'lucide-react';

import { useResponsive } from '../../hooks/useResponsive';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { FormField } from '../../components/ui/Form';
import { Input, PhoneInput, DateInput, Select } from '../../components/ui/Input';
import { DataTable, StatusBadge } from '../../components/ui';
import { KpiCard } from '../../components/analytics';
import { LineChart, BarChart } from '../../components/charts';
import { QuickActionCard, QuickActionGrid } from '../../components/navigation';

export default function ResponsiveAuditLab() {
  const { width, isMobile, isTablet, isLaptop, isDesktop, isTouchDevice } = useResponsive();

  // Simulated viewport width state
  const [simulatedWidth, setSimulatedWidth] = useState('full');

  const viewportPresets = [
    { label: '320px (iPhone SE / Fold)', width: '320px', icon: Smartphone },
    { label: '375px (iPhone 12/13/14)', width: '375px', icon: Smartphone },
    { label: '430px (iPhone Pro Max)', width: '430px', icon: Smartphone },
    { label: '600px (Small Tablet)', width: '600px', icon: Tablet },
    { label: '768px (iPad Portrait)', width: '768px', icon: Tablet },
    { label: '900px (iPad Landscape)', width: '900px', icon: Tablet },
    { label: '1024px (Small Laptop)', width: '1024px', icon: Laptop },
    { label: '1280px (Standard Desktop)', width: '1280px', icon: Monitor },
    { label: '1440px (FHD / Wide)', width: '1440px', icon: Monitor },
    { label: 'Native Viewport (100%)', width: 'full', icon: Maximize2 },
  ];

  // Test form state
  const [formData, setFormData] = useState({
    name: 'Aarav Sharma',
    phone: '9876543210',
    dob: '2008-05-14',
    branch: 'MPC',
  });

  // Sample table data
  const sampleColumns = [
    { accessor: 'rollNo', header: 'Roll No', sortable: true },
    { accessor: 'name', header: 'Student Name', sortable: true },
    { accessor: 'branch', header: 'Stream' },
    {
      accessor: 'status',
      header: 'Fee Status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
  ];

  const sampleStudents = [
    { id: 1, rollNo: '24MPC001', name: 'Aarav Sharma', branch: '1st Yr MPC', status: 'paid' },
    { id: 2, rollNo: '23BPC042', name: 'Priya K. Patel', branch: '2nd Yr BiPC', status: 'active' },
    { id: 3, rollNo: '24MEC015', name: 'Rohan Deshmukh', branch: '1st Yr MEC', status: 'pending' },
    { id: 4, rollNo: '23MPC088', name: 'Sneha Reddy', branch: '2nd Yr MPC', status: 'overdue' },
  ];

  // Sample chart data
  const sampleChartData = [
    { month: 'Jun', attendance: 92 },
    { month: 'Jul', attendance: 88 },
    { month: 'Aug', attendance: 85 },
    { month: 'Sep', attendance: 91 },
    { month: 'Oct', attendance: 94 },
    { month: 'Nov', attendance: 96 },
  ];

  return (
    <div className="space-y-8 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Stage 02 — Part 06 Cross-Device Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Advanced Responsive Design & Mobile-First Optimization Lab
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Verify layout elasticity, touch target compliance, horizontal table scrolling, responsive forms, and chart scaling across 320px mobile up to ultra-wide desktop monitors.
            </p>
          </div>

          {/* Current Device Metrics Indicator */}
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-4 min-w-[240px] text-xs space-y-1">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Live Viewport Telemetry
            </span>
            <div className="flex items-baseline justify-between font-mono">
              <span className="text-slate-400">Current Width:</span>
              <span className="text-white font-bold text-sm">{width}px</span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-400">Class:</span>
              <span className="text-indigo-400 font-semibold">
                {isMobile ? 'Mobile (<600px)' : isTablet ? 'Tablet (768px-1023px)' : isLaptop ? 'Laptop (1024px-1279px)' : 'Desktop (≥1280px)'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-slate-400">Touch Interface:</span>
              <span className="text-emerald-400 font-medium">
                {isTouchDevice ? 'Detected' : 'Mouse / Trackpad'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Simulated Viewport Width Switcher */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Simulate Viewport Container Widths</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            Active Constraint: <strong className="text-indigo-700">{simulatedWidth === 'full' ? '100% Fluid' : simulatedWidth}</strong>
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {viewportPresets.map((preset) => {
            const Icon = preset.icon;
            const isCurrent = simulatedWidth === preset.width;
            return (
              <button
                key={preset.width}
                type="button"
                onClick={() => setSimulatedWidth(preset.width)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  isCurrent
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Resizable Preview Container Canvas */}
      <div
        className="mx-auto transition-all duration-300 space-y-8"
        style={{
          maxWidth: simulatedWidth === 'full' ? '100%' : simulatedWidth,
        }}
      >
        {/* Section 1: KPI Grid Resiliency */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Responsive KPI Metrics Grid
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Total Enrolled"
              value="1,248"
              changePercent={5.4}
              changePeriod="vs last year"
            />
            <KpiCard
              title="Biometric Attendance"
              value="92.4%"
              changePercent={1.8}
              changePeriod="statutory compliant"
            />
            <KpiCard
              title="Term Collections"
              value="₹1.85 Cr"
              changePercent={12.1}
              changePeriod="on track"
            />
            <KpiCard
              title="Pending Fees"
              value="₹6.80 L"
              changePercent={-18.4}
              inverseTrend={true}
              changePeriod="dues reduced"
            />
          </div>
        </section>

        {/* Section 2: Responsive Form Field Wrapping */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            2. Multi-Column Fluid Form Architecture
          </h3>
          <Card>
            <CardHeader>
              <CardTitle>Admission Candidate Registration Form</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <FormField label="Full Legal Name" required>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Candidate name"
                    />
                  </FormField>

                  <FormField label="Parent / Guardian Contact" required>
                    <PhoneInput
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </FormField>

                  <FormField label="Date of Birth" required>
                    <DateInput
                      value={formData.dob}
                      onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    />
                  </FormField>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <Button variant="secondary" className="w-full sm:w-auto">
                    Reset Form
                  </Button>
                  <Button variant="primary" className="w-full sm:w-auto">
                    Save Candidate Record
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </section>

        {/* Section 3: Responsive Data Table with Horizontal Scroll */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3. Responsive Data Table with Touch Scrolling
            </h3>
            <span className="text-[11px] text-slate-400">
              Auto-scroll enabled on mobile
            </span>
          </div>

          <DataTable
            columns={sampleColumns}
            data={sampleStudents}
            selectable
            pageSize={4}
          />
        </section>

        {/* Section 4: Charts Responsiveness */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            4. Responsive SVG Charts Scaling
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <LineChart
              title="Attendance Rate Scalability"
              subtitle="SVG viewBox scales smoothly without clipping labels"
              data={sampleChartData}
              series={[{ key: 'attendance', name: 'Attendance %', color: '#183B56' }]}
              xAxisKey="month"
              height={260}
            />
            <BarChart
              title="Academic Stream Comparison"
              subtitle="Columns adjust proportional widths"
              data={sampleChartData}
              series={[{ key: 'attendance', name: 'Passing Rate %', color: '#21865B' }]}
              xAxisKey="month"
              height={260}
            />
          </div>
        </section>

        {/* Section 5: Touch-Friendly Quick Actions */}
        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            5. Minimum 44px Touch Target Quick Action Grid
          </h3>
          <QuickActionGrid>
            <QuickActionCard
              title="Mark Biometric Roll"
              description="Minimum 44px touch target with clear active feedback."
              badge="Touch Ready"
            />
            <QuickActionCard
              title="Fee Receipts"
              description="High contrast tap state for phone users."
              badge="Finance"
            />
            <QuickActionCard
              title="Hall Ticket Audit"
              description="Accessible on tablets and small screens."
              badge="Exams"
            />
            <QuickActionCard
              title="Publish Notice"
              description="Fluid stack layout on mobile devices."
              badge="Admin"
            />
          </QuickActionGrid>
        </section>
      </div>
    </div>
  );
}
