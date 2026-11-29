# Responsive Design, Mobile-First Optimization & Cross-Device Guidelines
## Stage 02 — Part 06 Documentation

This document describes the cross-device architecture, fluid scaling principles, mobile-first layouts, and touch optimization engineered for the **College Management & Student Portal System**.

---

## 1. Centralized Responsive Breakpoint System

The platform strictly avoids hardcoded pixel queries in favor of standardized design tokens defined in `client/src/theme/tokens.js`:

| Token Key | Viewport Width | Typical Target Hardware |
| :--- | :--- | :--- |
| `xs` | `320px` | Folded displays, iPhone SE, ultra-compact Android |
| `sm` | `375px` | Standard mobile (iPhone 12/13/14, Galaxy S series) |
| `md` | `600px` | Large mobile (iPhone Pro Max, Pixel XL, Phablets) |
| `tablet` | `768px` | Standard tablets (iPad portrait, Galaxy Tab) |
| `lg` | `900px` | Large tablets landscape |
| `laptop` | `1024px` | Small laptops, iPad Pro, Netbooks |
| `desktop` | `1280px` | Standard office monitors, MacBook Pro |
| `xl` | `1440px` | Large desktop displays |
| `wide` | `1920px` | Full HD widescreen monitors |
| `ultrawide`| `2560px` | QHD / 4K Ultrawide workstations |

---

## 2. Mobile-First Optimization Principles

1. **Touch Targets (WCAG 2.5.5)**: All interactive buttons, action chips, and navigation triggers maintain a minimum interactive hit area of `44x44px` on mobile/touch screens.
2. **Scroll Isolation**: When mobile drawers or modal overlays are active, background scrolling on `document.body` is locked, preventing accidental jump scrolling.
3. **Responsive Table Behavior**:
   - `DataTable` wraps rows inside a hardware-accelerated touch scroll container (`-webkit-overflow-scrolling: touch`).
   - Surfaces a helpful hint badge (`Scroll horizontally to view all columns`) on screens `<640px`.
   - `Pagination` switches to compact mode (`Page X of Y`) on mobile screens to prevent button overflow.
4. **Form Elasticity**:
   - Form fields stack into single-column layouts below `640px` and automatically scale into 2-column or 3-column grids on tablets and desktop monitors.
   - Action buttons expand to `100%` width on mobile screens for easy thumb reachability.
5. **Overlays & Dialog Viewports**:
   - Modals and drawers feature a strict `max-h-[90vh]` boundary with internal vertical scrolling to avoid mobile on-screen keyboard clipping.

---

## 3. Cross-Device Responsive Testing Lab

Access the dedicated responsive testing suite in the browser at:
**`/development/responsive`**

Features interactive simulation toggles for:
- 320px (iPhone SE)
- 375px (iPhone standard)
- 430px (iPhone Pro Max)
- 600px (Small tablet)
- 768px (iPad portrait)
- 900px (iPad landscape)
- 1024px (Laptop)
- 1280px (Desktop)
- 1440px (Wide FHD)
- 100% Native Fluid
