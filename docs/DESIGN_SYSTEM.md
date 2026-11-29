# Design System & UI/UX Guidelines

## 1. Visual Philosophy
The website delivers a modern, high-trust, premium educational platform feel (inspired by leading institutions and enterprise SaaS). It replaces dated legacy academic layouts with clean typography, generous whitespace, subtle border elevations, and responsive micro-interactions.

## 2. Color Palette
```
Primary Navy:       #1E293B (Tailwind slate-800) -> Main brand & header
Primary Indigo:     #4F46E5 (Tailwind indigo-600) -> Primary CTA & action items
Primary Indigo Dark:#4338CA (Tailwind indigo-700) -> Hover & active states
Accent Emerald:     #10B981 (Tailwind emerald-500)-> Success, fee paid, high attendance
Accent Amber:       #F59E0B (Tailwind amber-500)  -> Warnings, pending fees, upcoming dues
Accent Rose:        #F43F5E (Tailwind rose-500)   -> Critical errors, absent flags, overdue
Background Light:   #F8FAFC (Tailwind slate-50)   -> App shell background
Surface Card:       #FFFFFF (Pure White)          -> Card surfaces with subtle borders
Border Color:       #E2E8F0 (Tailwind slate-200)  -> Crisp divider borders
Text Main:          #0F172A (Tailwind slate-900)  -> Primary headings & values
Text Secondary:     #64748B (Tailwind slate-500)  -> Subtitles, labels & descriptions
```

## 3. Typography
- **Font Family**: Inter, system-ui, -apple-system, sans-serif.
- **Hierarchy**:
  - Display Title: `text-3xl font-bold tracking-tight text-slate-900`
  - Section Header: `text-xl font-semibold text-slate-800`
  - Card Title: `text-base font-semibold text-slate-800`
  - Body Text: `text-sm text-slate-600 leading-relaxed`
  - Metadata / Badges: `text-xs font-medium uppercase tracking-wider`

## 4. Layout & Spacing
- Container Max Width: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
- Grid Patterns: 1 col (mobile), 2 cols (tablet), 3/4 cols (desktop)
- Responsive Breakpoints:
  - `sm`: 640px
  - `md`: 768px (Tablet view, collapsible sidebar)
  - `lg`: 1024px (Desktop layout with fixed sidebar)
  - `xl`: 1280px (Wide monitor layout)
  - `2xl`: 1536px (High-res screens)

## 5. UI Components Standard
- **Buttons**:
  - Primary: `bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2 rounded-lg shadow-sm transition-all focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2`
  - Secondary: `bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium px-4 py-2 rounded-lg`
  - Danger: `bg-rose-600 hover:bg-rose-700 text-white font-medium px-4 py-2 rounded-lg`
- **Cards**:
  - `bg-white border border-slate-200 rounded-xl shadow-xs p-6 hover:shadow-sm transition-shadow`
- **Tables**:
  - Clean headers `bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider`
  - Row hover `hover:bg-slate-50/75 transition-colors`
  - Responsive scroll wrapper `overflow-x-auto rounded-lg border border-slate-200`
- **Badges**:
  - Rounded pills: `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`
  - Success: `bg-emerald-50 text-emerald-700 border border-emerald-200`
  - Warning: `bg-amber-50 text-amber-700 border border-amber-200`
  - Danger: `bg-rose-50 text-rose-700 border border-rose-200`
