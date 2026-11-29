# Institutional Design System & UI Specification

Stage 02 Part 01: Complete Design System Architecture & UI Foundation

---

## 1. Design Vision & Philosophy

The College Management Ecosystem is engineered with an **Institutional Light-First** visual architecture. It reflects:
- **Academic Rigor & Trust**: Deep navy (`#183B56`) anchors primary actions and headers, symbolizing permanence and institutional dignity.
- **Academic Distinction**: Warm gold (`#C49A45`) accents honor achievements, active highlights, and important institutional milestones.
- **Clarity & Legibility**: Ivory backgrounds (`#F7F8FA`) and clean white surfaces (`#FFFFFF`) eliminate visual fatigue for students, faculty, and administrators.
- **Accessibility & Restraint**: Adheres to WCAG 2.1 AA contrast standards, visible focus indicators, screen-reader semantics, and `prefers-reduced-motion` compliance.

---

## 2. Centralized Color Palette

| Token Role | Hex Code | Purpose |
|---|---|---|
| **Primary Navy** | `#183B56` | Primary brand identity, primary buttons, headers |
| **Primary Dark** | `#102A43` | Sidebars, active/hover states, top banners |
| **Primary Light** | `#DCEAF3` | Active item background, icon tints |
| **Primary Subtle** | `#EEF5FA` | Soft hover states, selected rows |
| **Academic Gold Accent** | `#C49A45` | Highlights, badges, honors, featured indicators |
| **Accent Dark** | `#9E7B32` | Text labels on light gold backgrounds |
| **Accent Light** | `#FDF6E2` | Pill backgrounds, subtle alert tints |
| **App Background** | `#F7F8FA` | Neutral soft off-white canvas |
| **Surface (Card)** | `#FFFFFF` | Cards, modals, dialogs, form backgrounds |
| **Secondary Surface** | `#F0F3F6` | Table headers, muted panels, input disabled |
| **Border Neutral** | `#E1E7EC` | Standard card and table borders |
| **Border Subtle** | `#EEF2F6` | Internal row dividers, card headers |
| **Border Strong** | `#CBD5E1` | Outlined elements, input hover borders |
| **Text Primary** | `#172B3A` | High-contrast body text, headings |
| **Text Secondary** | `#627386` | Subtitles, helper texts, table headers |
| **Text Muted** | `#8898AA` | Placeholders, timestamps, disabled labels |
| **Success** | `#21865B` | Paid fees, present attendance, active status |
| **Warning** | `#C58A28` | Pending reviews, upcoming deadlines |
| **Danger** | `#C84C4C` | Overdue fees, absent marks, destructive actions |
| **Info** | `#3277A8` | Academic announcements, informational alerts |

---

## 3. Typography Scale

- **Primary Font Family**: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif.
- **Serif Accent**: 'Playfair Display', Georgia, Cambria, serif.
- **Monospace Scale**: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace.

| Scale Token | Font Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| `display-hero` | 2.25rem (36px) | 700 Bold | 1.25 | Landing hero headings |
| `page-title` | 1.5rem (24px) | 700 Bold | 1.25 | Page titles (`PageHeader`) |
| `section-heading`| 1.25rem (20px) | 600 SemiBold | 1.375 | Card group / section headers |
| `card-title` | 1rem (16px) | 600 SemiBold | 1.5 | Card titles, modal titles |
| `body-base` | 0.875rem (14px) | 400 Regular | 1.5 | Main body copy, table content |
| `body-sm` | 0.8125rem (13px)| 400 Regular | 1.5 | Helper text, form descriptions |
| `caption-xs` | 0.75rem (12px) | 500 Medium | 1.5 | Badges, timestamps, footnotes |
| `label-2xs` | 0.6875rem (11px)| 600 SemiBold | 1.2 | Uppercase input labels, table heads |

---

## 4. Spacing, Radius & Elevation Tokens

### Spacing Scale
- `space-1`: 4px
- `space-2`: 8px
- `space-3`: 12px
- `space-4`: 16px
- `space-5`: 20px
- `space-6`: 24px
- `space-8`: 32px
- `space-10`: 40px
- `space-12`: 48px
- `space-16`: 64px

### Radius Scale
- `xs`: 2px
- `sm`: 4px (Buttons, badges)
- `md`: 8px (Cards, inputs, tables)
- `lg`: 12px (Modals, drawers)
- `full`: 9999px (Pills, avatars, switch toggles)

### Shadow Scale
- `shadow-xs`: `0 1px 2px 0 rgba(16, 42, 67, 0.04)`
- `shadow-sm`: `0 2px 4px -1px rgba(16, 42, 67, 0.06)`
- `shadow-md`: `0 4px 6px -1px rgba(16, 42, 67, 0.08)`
- `shadow-lg`: `0 10px 15px -3px rgba(16, 42, 67, 0.08)`
- `shadow-xl`: `0 20px 25px -5px rgba(16, 42, 67, 0.10)`

---

## 5. Responsive Breakpoint Matrix

| Device Class | Breakpoint | Target Resolution | Optimization Strategy |
|---|---|---|---|
| **Mobile** | `320px – 480px` | 320px, 375px, 430px | Single-column stack, full-width touch targets (min 44px), drawer navigation |
| **Tablet** | `481px – 1024px`| 768px, 1024px | 2-column grids, horizontal table scrolling with pinned columns |
| **Laptop** | `1025px – 1440px`| 1366px, 1440px | Standard multi-column dashboard, fixed sidebar |
| **Desktop** | `1441px – 1920px`| 1920px | Maximum 7xl container with balanced whitespace |

---

## 6. Component Library Directory (`client/src/components/ui/`)

| Component | Path | Key Variants & Props |
|---|---|---|
| `Button` | `ui/Button/Button.jsx` | `primary`, `secondary`, `outline`, `ghost`, `destructive`, `subtle`, `link`; sizes `xs`, `sm`, `md`, `lg`; `loading`, `disabled`, `leftIcon`, `rightIcon` |
| `IconButton` | `ui/Button/IconButton.jsx` | Compact action button with `ariaLabel` |
| `Input` | `ui/Input/Input.jsx` | Types: `text`, `email`, `password`, `number`, `search`; `error`, `helperText`, `leftIcon`, `rightIcon` |
| `Textarea` | `ui/Input/Textarea.jsx` | Multiline text input with `rows`, `error`, `helperText` |
| `Select` | `ui/Input/Select.jsx` | Native accessible select dropdown with chevron icon |
| `Checkbox` | `ui/Form/Checkbox.jsx` | Checked state, helper description, error display |
| `Radio` | `ui/Form/Radio.jsx` | Groupable radio option with description |
| `Switch` | `ui/Form/Switch.jsx` | Accessible toggle switch with `role="switch"` |
| `Badge` | `ui/Badge/Badge.jsx` | `primary`, `accent`, `success`, `warning`, `danger`, `info`, `neutral`; with optional `dot` indicator |
| `Avatar` | `ui/Avatar/Avatar.jsx` | Sizes `xs` to `xl`, image with initials fallback and status dot (`online`, `busy`, `away`, `offline`) |
| `Card` | `ui/Card/Card.jsx` | `standard`, `elevated`, `outlined`, `interactive`, `info`; `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| `Divider` | `ui/Divider/Divider.jsx` | Horizontal/vertical with optional text label |
| `Tooltip` | `ui/Tooltip/Tooltip.jsx` | Positions: `top`, `bottom`, `left`, `right`; hover & focus triggers |
| `Modal` | `ui/Modal/Modal.jsx` | Backdrop blur, escape key closing, scroll lock, sizes `sm` to `full` |
| `ConfirmDialog` | `ui/Modal/ConfirmDialog.jsx` | Preset alert dialogs (`warning`, `danger`, `info`, `success`) |
| `Drawer` | `ui/Drawer/Drawer.jsx` | Positions: `right`, `left`, `bottom` |
| `Dropdown` | `ui/Dropdown/Dropdown.jsx` | Click-outside dismissal, items, icons, destructive option |
| `Tabs` | `ui/Tabs/Tabs.jsx` | Variants: `line` and `pills`; ARIA tablist pattern |
| `Table` | `ui/Table/Table.jsx` | Sortable table headers, interactive hover rows, responsive wrapper |
| `Pagination` | `ui/Table/Pagination.jsx` | Dynamic page range, previous/next buttons, results counter |
| `Spinner` | `ui/Feedback/Spinner.jsx` | Sizes `xs` to `xl`, colors `primary`, `white`, `accent` |
| `Skeleton` | `ui/Feedback/Skeleton.jsx` | Shimmer pulse placeholders (`text`, `circle`, `rect`) |
| `Alert` | `ui/Feedback/Alert.jsx` | Variants: `info`, `success`, `warning`, `danger`; dismissible |

---

## 7. Interactive Preview Page

A dedicated interactive showcase is available at:
**Route**: `/development/design-system`
(Accessible directly from the Development Dashboard quick links).
