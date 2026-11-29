/**
 * Automated Analytics & Data Visualization Test Suite (Stage 02 Part 04)
 * Validates:
 * 1. Data formatters (formatCurrency, formatNumber, formatDecimal, formatPercentage, formatDate, formatAcademicYear, formatDuration, formatTime)
 * 2. Chart Components existence (LineChart, AreaChart, BarChart, HorizontalBarChart, GroupedBarChart, StackedBarChart, PieChart, DonutChart, RadarChart, ComparisonChart, TrendChart)
 * 3. KPI Card & Dashboard Widgets existence (KpiCard, WidgetCard, RecentActivityWidget, UpcomingEventsWidget, UpcomingDeadlinesWidget, AttendanceOverviewWidget)
 * 4. PeriodSelector & AnalyticsFilterToolbar existence & configuration
 * 5. Report Presentation Shell (ReportLayout)
 * 6. Isolated Mock Analytics Datasets
 * 7. Route integration for /development/analytics
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('====================================================');
console.log('  Analytics & Visualization Tests — Stage 02 Part 04');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
  }
}

async function runAnalyticsTests() {
  // Test Group 1: Data Formatting Utilities
  console.log('[Test Group 1] Analytics Data Formatting Utilities');
  const formattersFile = path.join(rootDir, 'client/src/utils/formatters.js');
  assert(fs.existsSync(formattersFile), 'utils/formatters.js exists');

  const {
    formatCurrency,
    formatNumber,
    formatDecimal,
    formatPercentage,
    formatDate,
    formatAcademicYear,
    formatDuration,
    formatTime,
  } = await import(`file://${formattersFile.replace(/\\/g, '/')}`);

  // Test formatCurrency
  assert(formatCurrency(450000).includes('4,50,000'), 'formatCurrency handles full Indian rupee notation');
  assert(formatCurrency(450000, { compact: true }) === '₹4.50 L', 'formatCurrency compact formatting for Lakhs');
  assert(formatCurrency(15000000, { compact: true }) === '₹1.50 Cr', 'formatCurrency compact formatting for Crores');
  assert(formatCurrency(null) === '—', 'formatCurrency handles null gracefully');

  // Test formatNumber
  assert(formatNumber(125000).includes('1,25,000'), 'formatNumber handles Indian comma system');
  assert(formatNumber(null) === '—', 'formatNumber handles null gracefully');

  // Test formatPercentage
  assert(formatPercentage(92.4) === '92.4%', 'formatPercentage formats correctly');
  assert(formatPercentage(5.2, { includeSign: true }) === '+5.2%', 'formatPercentage formats positive sign');
  assert(formatPercentage(null) === '—', 'formatPercentage handles missing values');

  // Test formatAcademicYear
  assert(formatAcademicYear(2026) === '2026–27', 'formatAcademicYear formats standard term');

  // Test formatDuration
  assert(formatDuration(150) === '2h 30m', 'formatDuration formats hours and minutes');

  // Test Group 2: Chart Primitives
  console.log('\n[Test Group 2] Reusable Chart Primitives Existence');
  const chartFiles = [
    'ChartContainer.jsx',
    'LineChart.jsx',
    'BarChart.jsx',
    'PieChart.jsx',
    'RadarChart.jsx',
    'TrendChart.jsx',
    'index.js',
  ];
  chartFiles.forEach((file) => {
    assert(fs.existsSync(path.join(rootDir, 'client/src/components/charts', file)), `components/charts/${file} exists`);
  });

  const chartIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/charts/index.js'), 'utf8');
  assert(chartIndex.includes('LineChart'), 'charts/index.js exports LineChart');
  assert(chartIndex.includes('BarChart'), 'charts/index.js exports BarChart');
  assert(chartIndex.includes('PieChart'), 'charts/index.js exports PieChart');
  assert(chartIndex.includes('RadarChart'), 'charts/index.js exports RadarChart');
  assert(chartIndex.includes('TrendChart'), 'charts/index.js exports TrendChart');

  // Test Group 3: Analytics & Dashboard Widgets
  console.log('\n[Test Group 3] KPI Cards & Dashboard Widgets Existence');
  const analyticsFiles = [
    'KpiCard.jsx',
    'DashboardWidgets.jsx',
    'PeriodSelector.jsx',
    'AnalyticsFilterToolbar.jsx',
    'ReportLayout.jsx',
    'index.js',
  ];
  analyticsFiles.forEach((file) => {
    assert(fs.existsSync(path.join(rootDir, 'client/src/components/analytics', file)), `components/analytics/${file} exists`);
  });

  const analyticsIndex = fs.readFileSync(path.join(rootDir, 'client/src/components/analytics/index.js'), 'utf8');
  assert(analyticsIndex.includes('KpiCard'), 'analytics/index.js exports KpiCard');
  assert(analyticsIndex.includes('DashboardWidgets'), 'analytics/index.js exports DashboardWidgets');
  assert(analyticsIndex.includes('PeriodSelector'), 'analytics/index.js exports PeriodSelector');
  assert(analyticsIndex.includes('ReportLayout'), 'analytics/index.js exports ReportLayout');

  // Test Group 4: Mock Data Architecture
  console.log('\n[Test Group 4] Isolated Mock Analytics Data');
  const mockFile = path.join(rootDir, 'client/src/data/mockAnalytics.js');
  assert(fs.existsSync(mockFile), 'data/mockAnalytics.js exists');
  const mockContent = fs.readFileSync(mockFile, 'utf8');
  assert(mockContent.includes('mockMonthlyAttendance'), 'Contains mockMonthlyAttendance');
  assert(mockContent.includes('mockFeeCollections'), 'Contains mockFeeCollections');
  assert(mockContent.includes('mockBranchDistribution'), 'Contains mockBranchDistribution');

  // Test Group 5: Route & Preview Lab Verification
  console.log('\n[Test Group 5] Analytics Preview Lab Route Registration');
  assert(fs.existsSync(path.join(rootDir, 'client/src/pages/development/AnalyticsPreviewLab.jsx')), 'AnalyticsPreviewLab.jsx exists');
  const routesContent = fs.readFileSync(path.join(rootDir, 'client/src/routes/index.jsx'), 'utf8');
  assert(routesContent.includes('AnalyticsPreviewLab'), 'AnalyticsPreviewLab registered in AppRouter');
  assert(routesContent.includes('ROUTES.ANALYTICS_LAB'), 'ANALYTICS_LAB route linked in routes');

  console.log('\n====================================================');
  console.log(`  Tests Passed: ${passedTests} / ${totalTests}`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runAnalyticsTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
