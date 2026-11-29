# Global Layout Architecture & Shell Specifications

Stage 02 Part 02: Public Website Shell, Multi-Role Dashboard Shell & Reusable Page Structure

---

## 1. Architectural Strategy & Shell Environments

The College Management System provides two primary application environments sharing the same unified design token system:

```text
React / Vite Application Router
  ├── 1. Public Website Shell (PublicLayout.jsx)
  │     ├── PublicHeader (Desktop Nav, Admission CTA, Mobile Drawer)
  │     ├── Main Content Viewport (Hero, About, Streams, Facilities, Contact)
  │     └── PublicFooter (Accreditation, Streams, Portals, Campus Contact, Legal)
  │
  ├── 2. Authenticated Dashboard Shell (DashboardLayout.jsx)
  │     ├── DashboardSidebar (Desktop Persistent/Collapsible + Mobile Drawer)
  │     ├── DashboardTopbar (Breadcrumbs, Search, Alerts, User Profile Dropdown)
  │     └── Main Content Viewport (KPIs, Data Tables, Forms, Module Pages)
  │
  ├── 3. Authentication Shell (AuthLayout.jsx)
  │     └── Centered institutional branding, SSL security badge, and auth cards
  │
  └── 4. Standalone Minimal Shell (MinimalLayout.jsx)
        └── Clean viewport for 404 error page, print ledgers, or distraction-free flows
```

---

## 2. Public Website Shell (`PublicLayout.jsx`)

Applied to all prospective student, parent, and institutional informational routes (`/`, `/about`, `/branches`, `/facilities`, `/contact`, `/announcements`).

### Header Features (`PublicHeader.jsx`):
- **Desktop View**: Full horizontal navigation with active route highlights (`#183B56` primary and `#EEF5FA` active pill).
- **Admission CTA**: High-visibility direct action button linking to admission pre-registration.
- **Portal Sign In**: Direct entrance for enrolled students, parents, faculty, and administrative staff.
- **Mobile Drawer**:
  - Hamburger toggle on tablet/mobile screens.
  - Slide-in panel with `z-[1400]`.
  - Darkened background backdrop (`#102A43/60`) with CSS blur (`backdrop-blur-xs`).
  - Automatic route-click dismissal, Escape-key dismissal, and body scroll-lock (`document.body.style.overflow = 'hidden'`).

### Footer Features (`PublicFooter.jsx`):
- Config-driven through `client/src/config/navigation.config.js`.
- Institutional identity, college code, and State Board accreditation badge.
- 4 organized columns: Academic Streams (MPC, BiPC, MA), Student Resources, Campus Office details, and Legal links.

---

## 3. Authenticated Dashboard Shell (`DashboardLayout.jsx`)

Configured to dynamically support all **8 system roles**:
1. `super_admin`: System governance, audit logs, configuration.
2. `principal`: Central command, attendance KPIs, marks approval, revenue summary, admissions review.
3. `admin_staff`: Operations, student records, timetables, helpdesk.
4. `faculty`: Classroom workspace, attendance marking, grading ledger, homework uploads.
5. `student`: My attendance, marks card, online fee payment, timetable.
6. `parent`: Ward monitoring, attendance notifications, fee receipts, teacher remarks.
7. `accountant`: Fee collections, dues tracking, Razorpay payment reconciliation.
8. `admission_staff`: Application pipeline, document verification, enrollment numbers.

### Sidebar Architecture (`DashboardSidebar.jsx`):
- **Desktop (>= 1024px)**: Fixed persistent sidebar (`w-64`), with single-click collapse to compact icon mode (`w-20`).
- **Collapsible Mode**: Collapsed state automatically activates hover tooltips (`Tooltip.jsx`) showing link titles.
- **Mobile (< 1024px)**: Automatically switches to a slide-in drawer with modal backdrop and Escape key listener.
- **Safe Fallback**: `getNavigationForRole(role)` safely renders standard default navigation if an unknown or undefined role is supplied, preventing application crashes.

### Topbar Architecture (`DashboardTopbar.jsx`):
- **Dynamic Breadcrumbs**: Automatically parses URL segments into interactive navigational breadcrumb trails.
- **Quick Search Indicator**: Visual shortcut placeholder for global record search (`⌘K`).
- **Notification Center**: Bell icon with institutional badge indicator.
- **Profile Menu**: Popover dropdown with user name, email, role badge, profile settings, and portal sign-out.

---

## 4. Reusable Page Structure Components (`client/src/components/common/`)

| Component | Purpose & Features |
|---|---|
| `PageContainer` | Responsive max-width container (`5xl`, `6xl`, `7xl`, `full`) with gutter padding |
| `PageHeader` | Standard title, subtitle, breadcrumb trail, and action button container |
| `PageTitle` & `PageDescription` | Standardized typography primitives for views |
| `Breadcrumbs` | Interactive trail with chevron separators and home anchor |
| `ContentSection` | Section wrapper with title, header actions, and white/muted card surface |
| `SectionHeader` | Subtle divider header for cards and panel groupings |
| `ResponsiveGrid` | Auto-stacking grid for 1, 2, 3, or 4 columns with standardized gaps |
| `DashboardCard` | Standardized metric / KPI card with title, large numeric value, icon, and positive/negative trend pill |
| `LoadingSection` | Accessible async loading placeholder with circular spinner and message |
| `ContentDivider` | Structural divider with optional uppercase center label |
| `EmptyState` | Standardized zero-record placeholder with icon, description, and primary CTA |

---

## 5. Responsive Breakpoint Optimization

All layout components have been verified across the 8 standard viewports:
- `320px` (Small mobile): Full-width drawer, compact single-column metric stacks, touch targets >= 44px.
- `375px` & `430px` (Standard/Large mobile): Fluid layout without horizontal overflow.
- `768px` (Tablet): 2-column metric cards, topbar controls preserved.
- `1024px` (Laptop): Persistent sidebar, multi-column dashboard workspace.
- `1440px` & `1920px` (Desktop): Balanced 7xl container with consistent margins.

---

## 6. Layout Preview Showcase

A live interactive showcase demonstrating all public and dashboard layout shells is available at:
**Route**: `/development/layouts`
(Accessible directly from the Development Dashboard).
