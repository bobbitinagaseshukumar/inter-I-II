import React, { useState } from 'react';
import {
  Users,
  GraduationCap,
  IndianRupee,
  Clock,
  CheckCircle,
  TrendingUp,
  AlertOctagon,
  Award,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

import {
  LineChart,
  AreaChart,
  BarChart,
  HorizontalBarChart,
  GroupedBarChart,
  StackedBarChart,
  PieChart,
  DonutChart,
  RadarChart,
  ComparisonChart,
  TrendChart,
} from '../../components/charts';

import {
  KpiCard,
  RecentActivityWidget,
  UpcomingEventsWidget,
  UpcomingDeadlinesWidget,
  AttendanceOverviewWidget,
  PeriodSelector,
  AnalyticsFilterToolbar,
  ReportLayout,
} from '../../components/analytics';

import { DataTable, StatusBadge } from '../../components/ui';
import { useToast } from '../../hooks';
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
  formatDate,
  formatAcademicYear,
} from '../../utils/formatters';

import {
  mockMonthlyAttendance,
  mockFeeCollections,
  mockBranchDistribution,
  mockExamPassRates,
  mockSubjectScores,
  mockAdmissionFunnel,
  mockAcademicRadarMetrics,
  mockRecentActivities,
  mockUpcomingEvents,
  mockUpcomingDeadlines,
} from '../../data/mockAnalytics';

export default function AnalyticsPreviewLab() {
  const toast = useToast();

  // Period filter state
  const [selectedPeriod, setSelectedPeriod] = useState('this_month');
  const [customRange, setCustomRange] = useState({ startDate: '2026-11-01', endDate: '2026-11-30' });

  // Filter toolbar state
  const [filterValues, setFilterValues] = useState({
    academicYear: '2026',
    branch: 'MPC',
    studentYear: '1',
    section: 'A',
    status: '',
  });

  const filterOptions = {
    academicYear: [
      { value: '2026', label: '2026 - 2027' },
      { value: '2025', label: '2025 - 2026' },
    ],
    branch: [
      { value: 'MPC', label: 'MPC (Maths, Physics, Chem)' },
      { value: 'BiPC', label: 'BiPC (Biology, Physics, Chem)' },
      { value: 'MEC', label: 'MEC (Maths, Econ, Commerce)' },
      { value: 'CEC', label: 'CEC (Civics, Econ, Commerce)' },
    ],
    studentYear: [
      { value: '1', label: '1st Year (Junior Inter)' },
      { value: '2', label: '2nd Year (Senior Inter)' },
    ],
    section: [
      { value: 'A', label: 'Section A (Elite Batch)' },
      { value: 'B', label: 'Section B' },
      { value: 'C', label: 'Section C' },
    ],
    status: [
      { value: 'active', label: 'Active Students' },
      { value: 'pending_fee', label: 'Fee Overdue' },
    ],
  };

  const handleFilterChange = (key, val) => {
    setFilterValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleResetFilters = () => {
    setFilterValues({ academicYear: '', branch: '', studentYear: '', section: '', status: '' });
    toast.info('Analytics filters reset to default scope.');
  };

  // State toggle for empty / loading simulation
  const [simLoading, setSimLoading] = useState(false);
  const [simEmpty, setSimEmpty] = useState(false);

  // Sparkline data for KPI cards
  const trendUp = [{ value: 10 }, { value: 25 }, { value: 30 }, { value: 45 }, { value: 60 }];
  const trendDown = [{ value: 50 }, { value: 42 }, { value: 38 }, { value: 30 }, { value: 20 }];

  // Comparison items
  const comparisonItems = [
    { label: 'Junior Inter Attendance', current: 92, target: 85, unit: '%' },
    { label: 'Senior Inter Attendance', current: 89, target: 85, unit: '%' },
    { label: 'Term Fee Collection', current: 78, target: 95, unit: '%' },
    { label: 'Pre-Final Syllabus Coverage', current: 85, target: 90, unit: '%' },
  ];

  // Report table sample data
  const reportColumns = [
    { key: 'branch', label: 'Branch / Stream', sortable: true },
    { key: 'total', label: 'Total Enrolled', sortable: true },
    { key: 'attendance', label: 'Avg Attendance', render: (val) => `${val}%` },
    { key: 'feeCollected', label: 'Fees Collected', render: (val) => formatCurrency(val, { compact: true }) },
    { key: 'status', label: 'Health Status', render: (val) => <StatusBadge status={val} size="sm" /> },
  ];

  const reportData = [
    { id: 1, branch: '1st Year MPC', total: 180, attendance: 94.2, feeCollected: 4500000, status: 'active' },
    { id: 2, branch: '2nd Year MPC', total: 160, attendance: 91.8, feeCollected: 4200000, status: 'active' },
    { id: 3, branch: '1st Year BiPC', total: 140, attendance: 88.5, feeCollected: 3500000, status: 'active' },
    { id: 4, branch: '2nd Year BiPC', total: 140, attendance: 89.1, feeCollected: 3600000, status: 'active' },
    { id: 5, branch: '1st Year MEC', total: 90, attendance: 82.4, feeCollected: 1800000, status: 'pending' },
  ];

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Stage 02 — Part 04 Architecture Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Data Visualization, Charts & Analytics Dashboard Engine
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              Lightweight, responsive SVG chart primitives, academic KPI cards, period controls, filter toolbars, and print-ready report shells. All data rendered below uses isolated demonstration mock data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSimLoading(!simLoading)}
              className={`text-xs font-semibold px-3 py-2 rounded-lg border transition ${
                simLoading
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {simLoading ? 'Disable Loading State' : 'Simulate Loading'}
            </button>
            <button
              type="button"
              onClick={() => setSimEmpty(!simEmpty)}
              className={`text-xs font-semibold px-3 py-2 rounded-lg border transition ${
                simEmpty
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {simEmpty ? 'Restore Sample Data' : 'Simulate Empty State'}
            </button>
          </div>
        </div>
      </div>

      {/* Global Period Selector & Filter Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Reporting Period Scope
          </div>
          <PeriodSelector
            selected={selectedPeriod}
            onChange={(p) => {
              setSelectedPeriod(p);
              toast.info(`Analytics period scoped to: ${p}`);
            }}
            startDate={customRange.startDate}
            endDate={customRange.endDate}
            onDateChange={(k, v) => setCustomRange((prev) => ({ ...prev, [k]: v }))}
          />
        </div>

        <AnalyticsFilterToolbar
          filters={filterOptions}
          values={filterValues}
          onChange={handleFilterChange}
          onReset={handleResetFilters}
        />
      </div>

      {/* Section 1: Academic KPI Cards */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-600" />
          <span>1. Key Performance Indicator (KPI) Metric Cards</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Total Enrolled Students"
            value={formatNumber(1248)}
            changePercent={5.4}
            changePeriod="vs previous academic year"
            trendData={trendUp}
            icon={Users}
            loading={simLoading}
            empty={simEmpty}
          />
          <KpiCard
            title="Biometric Attendance Rate"
            value={formatPercentage(92.4)}
            changePercent={1.8}
            changePeriod="above 85% mandatory limit"
            trendData={trendUp}
            icon={CheckCircle}
            loading={simLoading}
            empty={simEmpty}
          />
          <KpiCard
            title="Term Fees Realized"
            value={formatCurrency(18500000, { compact: true })}
            changePercent={12.1}
            changePeriod="on-track collection"
            trendData={trendUp}
            icon={IndianRupee}
            loading={simLoading}
            empty={simEmpty}
          />
          <KpiCard
            title="Overdue Fee Balance"
            value={formatCurrency(680000, { compact: true })}
            changePercent={-18.4}
            inverseTrend={true}
            changePeriod="18.4% reduction in dues"
            trendData={trendDown}
            icon={AlertOctagon}
            loading={simLoading}
            empty={simEmpty}
          />
        </div>
      </section>

      {/* Section 2: Core Academic Visualizations (Line, Area, Grouped Bar) */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-600" />
          <span>2. Trend Analytics & Academic Performance Charts</span>
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Monthly Attendance Trend (Area Chart) */}
          <AreaChart
            title="Monthly Student Attendance Trend"
            subtitle="Overall collegiate average vs. 85% government statutory threshold"
            dateRange="Academic Year 2026-27"
            data={simEmpty ? [] : mockMonthlyAttendance}
            series={[
              { key: 'value', name: 'Actual Attendance %', color: '#183B56' },
              { key: 'target', name: 'Statutory Target (85%)', color: '#C49A45' },
            ]}
            xAxisKey="label"
            yAxisFormatter={(v) => `${v}%`}
            loading={simLoading}
            empty={simEmpty}
          />

          {/* Grouped Bar: Fee Collection vs Pending */}
          <GroupedBarChart
            title="Monthly Fee Inflow & Receivables"
            subtitle="Real-time collection vs pending student dues by month"
            dateRange="Last 8 Months"
            data={simEmpty ? [] : mockFeeCollections}
            series={[
              { key: 'collected', name: 'Collected Amount', color: '#21865B' },
              { key: 'pending', name: 'Pending Dues', color: '#C84C4C' },
            ]}
            xAxisKey="label"
            yAxisFormatter={(v) => formatCurrency(v, { compact: true })}
            loading={simLoading}
            empty={simEmpty}
          />
        </div>
      </section>

      {/* Section 3: Branch Distribution & Multi-Series Comparative Charts */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-indigo-600" />
          <span>3. Stream Distribution, Stacked Charts & Academic Radar</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Stream Distribution Donut */}
          <DonutChart
            title="Student Distribution by Stream"
            subtitle="Configurable intermediate college branches"
            donutLabel="Total Students"
            donutValue={formatNumber(985)}
            data={simEmpty ? [] : mockBranchDistribution}
            valueFormatter={(v) => formatNumber(v)}
            loading={simLoading}
            empty={simEmpty}
          />

          {/* Stacked Bar: Unit Test Examination Marks */}
          <StackedBarChart
            title="Examination Pass Rates across Streams"
            subtitle="Unit & Term exams performance by branch"
            data={simEmpty ? [] : mockExamPassRates}
            series={[
              { key: 'mpc', name: 'MPC Stream', color: '#183B56' },
              { key: 'bipc', name: 'BiPC Stream', color: '#21865B' },
              { key: 'mec', name: 'MEC Stream', color: '#C49A45' },
            ]}
            xAxisKey="label"
            yAxisFormatter={(v) => `${v}%`}
            loading={simLoading}
            empty={simEmpty}
          />

          {/* Radar Chart: Collegiate Performance Matrix */}
          <RadarChart
            title="Comprehensive Institutional Radar"
            subtitle="Collegiate average vs benchmark"
            data={simEmpty ? [] : mockAcademicRadarMetrics}
            metricKey="subject"
            series={[
              { key: 'A', name: 'Junior Inter (1st Yr)', color: '#183B56' },
              { key: 'B', name: 'Senior Inter (2nd Yr)', color: '#C49A45' },
            ]}
            loading={simLoading}
            empty={simEmpty}
          />
        </div>
      </section>

      {/* Section 4: Horizontal Rankings & Target Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Subject-Wise Examination Averages"
          subtitle="Pre-Final academic scores evaluated out of 100"
          data={simEmpty ? [] : mockSubjectScores}
          series={[{ key: 'score', name: 'Class Average', color: '#3277A8' }]}
          xAxisKey="label"
          yAxisFormatter={(v) => `${v}`}
          loading={simLoading}
          empty={simEmpty}
        />

        <ComparisonChart
          title="Key Institutional Targets vs Actual Status"
          subtitle="Government compliance and academic syllabus targets"
          items={simEmpty ? [] : comparisonItems}
          loading={simLoading}
          empty={simEmpty}
        />
      </section>

      {/* Section 5: Generic Dashboard Widgets */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Clock className="w-5 h-5 text-indigo-600" />
          <span>4. Multi-Role Dashboard Widgets</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <AttendanceOverviewWidget
            overallRate={92.4}
            presentCount={1140}
            totalStudents={1234}
            onViewDetails={() => toast.info('Navigating to Detailed Attendance Roster...')}
          />
          <RecentActivityWidget
            activities={mockRecentActivities}
            onViewAll={() => toast.info('Opening Full Activity Audit Log...')}
          />
          <UpcomingEventsWidget
            events={mockUpcomingEvents}
            onViewCalendar={() => toast.info('Opening Institutional Event Calendar...')}
          />
          <UpcomingDeadlinesWidget
            deadlines={mockUpcomingDeadlines}
            onViewAll={() => toast.info('Opening Deadlines & Task Queue...')}
          />
        </div>
      </section>

      {/* Section 6: Official Academic Report Presentation Shell */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Award className="w-5 h-5 text-indigo-600" />
          <span>5. Print-Ready Academic Report Component Foundation</span>
        </h2>

        <ReportLayout
          title="Consolidated Academic & Revenue Executive Summary"
          subtitle="Comprehensive institutional performance audit covering 1st & 2nd Year Intermediate batches"
          reportCode="REP-COLLEGE-2026-Q3"
          generatedBy="Principal Dr. K. V. Ramanathan, Ph.D."
          filtersApplied={[
            { label: 'Academic Term', value: 'Term 2 (2026-27)' },
            { label: 'Campus', value: 'Main Academic Block' },
            { label: 'Branches Included', value: 'MPC, BiPC, MEC' },
          ]}
          summaryItems={[
            { label: 'Total Enrolled', value: '1,248' },
            { label: 'Biometric Attendance', value: '92.4%' },
            { label: 'Term Revenue', value: '₹1.85 Cr' },
            { label: 'Passing Average', value: '89.6%' },
          ]}
          onExportPdf={() => toast.info('PDF Export preview triggered. (Production exporter will link in Stage 19)')}
          onExportExcel={() => toast.info('Excel Export preview triggered. (Production exporter will link in Stage 19)')}
          onExportCsv={() => toast.info('CSV Export preview triggered.')}
          onPrint={() => window.print()}
        >
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Branch-Wise Academic Performance & Fee Breakdown Table
            </h4>
            <DataTable
              columns={reportColumns}
              data={reportData}
              pageSize={5}
            />
          </div>
        </ReportLayout>
      </section>
    </div>
  );
}
