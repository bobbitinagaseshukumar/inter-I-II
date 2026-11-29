# Data Visualization, Charts, Analytics UI & Reporting Architecture
## Stage 02 — Part 04 Documentation

This document describes the responsive SVG charting primitives, academic KPI cards, multi-role dashboard widgets, period controls, analytics filter toolbars, and print-ready report presentation shells engineered for the **College Management & Student Portal System**.

---

## 1. Architectural Strategy & Lightweight SVG Primitives

Instead of introducing heavy, brittle charting frameworks that bloat client bundle sizes or impose breaking changes, the College Management System uses **native, modular, accessible SVG components** backed by design tokens.

### Advantages:
1. **Zero Runtime Weight / Dependency-Free**: No Recharts, Chart.js, or D3 bundle overhead (~150KB+ saved).
2. **Infinite Scalability & Responsiveness**: Native `viewBox` coordinates automatically adjust across 320px mobile viewports up to 4K displays.
3. **WCAG 2.1 AA Accessibility**: Built-in screen reader summaries (`accessibleSummary`), distinct shape geometries, high-contrast palette, and hover focus states.
4. **Standardized Wrapper (`ChartContainer`)**: All charts share identical loading skeletons, empty state placeholders, error boundaries with retry callbacks, and header actions.

---

## 2. Reusable Chart Components Catalog

### 2.1 `LineChart` & `AreaChart`
- Single or multi-series time-series tracking.
- Features: SVG area fill gradients, dash gridlines, data points, interactive vertical cursor line, and hover tooltip.
- Applications: Monthly student attendance rates, semester fee collection trajectory.

### 2.2 `BarChart`, `HorizontalBarChart`, `GroupedBarChart` & `StackedBarChart`
- Supports single series, grouped comparisons, stacked percentages, and horizontal rankings.
- Features: Automatic scale calculation, value labels, hover tooltips, and rounded corners.
- Applications: Stream pass rates (MPC vs BiPC vs MEC), subject averages, term-by-term fee comparisons.

### 2.3 `PieChart` & `DonutChart`
- Proportional categorical distribution.
- Features: Calculated arc paths, interactive slice expansion on hover, center total display (Donut), and tabular legend with percentage share.
- Applications: Branch distribution (MPC, BiPC, MEC, CEC), gender ratios, bus transport coverage.

### 2.4 `RadarChart` (Spider Chart)
- Multi-dimensional competency assessment.
- Features: Concentric polygonal webs, radial metric spokes, and comparative student vs class average series polygons.
- Applications: Holistic academic student profile (Attendance, Assignments, Unit Tests, Lab Practicals, Discipline, Extracurricular).

### 2.5 `ComparisonChart` & `TrendChart`
- `ComparisonChart`: Target vs Actual horizontal progress indicators with statutory threshold pins.
- `TrendChart`: Ultra-compact sparkline for KPI cards and table cells with positive/negative color mapping.

---

## 3. Academic KPI Metric Cards (`KpiCard`)

Engineered for executive oversight (Principal, Admin, Management):
- **Variants**: `count`, `currency`, `percentage`, `growth`, `pending`, `average`.
- **Intelligent Trends**: Distinguishes between positive increases (e.g., attendance) vs negative increases (e.g., overdue fees or complaints via `inverseTrend={true}`).
- **Embedded Sparkline**: Optional mini-trend preview.

---

## 4. Multi-Role Dashboard Widgets

Reusable modular widget cards ready for future dashboard integration:
- **`RecentActivityWidget`**: Chronological event logs with user attribution and status badges.
- **`UpcomingEventsWidget`**: Institutional calendar previews with date blocks and tags.
- **`UpcomingDeadlinesWidget`**: Actionable tasks and fee deadlines with countdown indicators.
- **`AttendanceOverviewWidget`**: College-wide biometric summary with progress bars and headcounts.

---

## 5. Controls, Filters & Reporting Shells

- **`PeriodSelector`**: Interval switcher (`Today`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Previous Month`, `This Term`, `Custom Range`).
- **`AnalyticsFilterToolbar`**: Multi-dimensional facet selector (Academic Year, Stream/Branch, Year, Section, Status) with active pill counters and one-click reset.
- **`ReportLayout`**: Print-ready academic document container with institution reference codes, verification seals, summary statistics, export buttons (PDF, Excel, CSV, Print), and signature approval zones.

---

## 6. Demonstration & Preview Lab

Access the interactive preview at:
**`/development/analytics`**
Demonstrates simulated loading states, empty dataset handling, live date filters, and sample mock data.
