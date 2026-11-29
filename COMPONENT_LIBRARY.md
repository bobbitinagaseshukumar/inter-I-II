# Component Library & Design System Primitives Documentation
## Stage 02 — Part 03 Architecture Guide

This document describes the enterprise-grade component library, advanced form elements, data tables, and design-system primitives constructed for the **College Management & Student Portal System**.

---

## 1. Architectural Philosophy

1. **Academic Institution First**: All components are tailored specifically for high-density academic administrative workflows (student rosters, marks calculation, timetable grids, multi-file document uploads, parent communications).
2. **Accessible by Default (WCAG 2.1 AA)**: Keyboard navigable, explicit ARIA roles, high-contrast states, and screen reader announcements.
3. **Pure Modern Stack**: React 18+, Vanilla CSS Variables (Tokens), Lucide React iconography, Zero heavy UI component framework dependencies (No Material UI, No AntD).
4. **Predictable Component Interface**: Standardized prop patterns across all form controls (`value`, `onChange`, `error`, `disabled`, `required`, `size`).

---

## 2. Component Catalog & API Reference

### 2.1 Form Controls & Advanced Inputs

#### `FormField`
Standardized wrapper component for form inputs providing labels, required indicators, hint texts, and error messages.
```jsx
import { FormField } from '@/components/ui/Form';

<FormField label="Full Legal Name" required error={errors.fullName} hint="As registered in 10th marks card">
  <Input value={values.fullName} onChange={(e) => setFieldValue('fullName', e.target.value)} />
</FormField>
```

#### `PhoneInput`
Specialized telephone input with country code selector (`+91` default for Indian intermediate colleges) and auto-formatting.
- **Props**: `countryCode`, `onCountryChange`, `value`, `onChange`, `error`, `placeholder`, `disabled`.

#### `DateInput` / `TimeInput` / `DateTimeInput`
Native calendar and time pickers with standardized focus outlines and ISO date format handling.
- **Props**: `value`, `onChange`, `min`, `max`, `error`, `disabled`.

#### `MultiSelect`
Searchable multiple-selection dropdown with selected items rendered as removable chips.
- **Props**: `options: Array<{ value, label, badge? }>`, `value: Array<string>`, `onChange`, `placeholder`, `disabled`.

#### `FileUpload`
Drag-and-drop document upload container with real-time file size limits, accepted MIME type validation, file list inspection, and file deletion.
- **Props**: `accept: string`, `maxSizeMb: number`, `multiple: boolean`, `value: Array<File>`, `onChange`, `error`, `label`.

---

### 2.2 Client-Side Validation Engine (`useFormValidation`)

Lightweight, reactive client-side validation hook providing field-level touch tracking, blur validation, and full submit verification.

```javascript
import { useFormValidation, validators } from '@/hooks';

const validationRules = {
  studentName: [validators.required, validators.minLength(3)],
  email: [validators.required, validators.email],
  contactNumber: [validators.required, validators.phone],
  sscPercentage: [validators.required, validators.numericRange(35, 100)]
};

const { values, errors, touched, handleChange, handleBlur, validateAll } = useFormValidation(
  initialValues,
  validationRules
);
```

#### Available Built-in Validators:
- `validators.required(value, fieldName?)`
- `validators.email(value)`
- `validators.phone(value)`
- `validators.minLength(min)(value, fieldName?)`
- `validators.maxLength(max)(value, fieldName?)`
- `validators.numericRange(min, max)(value, fieldName?)`
- `validators.password(value)`
- `validators.matches(targetValue, targetFieldName)(value)`
- `validators.custom((value) => boolean, errorMessage)`

---

### 2.3 16-State Centralized Status Badge (`StatusBadge`)

Maps all academic workflow states to predefined semantic design tokens.

| State Category | Domain States | Token Variant |
| :--- | :--- | :--- |
| **Positive / Approved** | `active`, `approved`, `completed`, `paid`, `present`, `published` | `success` (Emerald) |
| **Pending / In-Progress** | `pending`, `in_progress`, `late`, `submitted` | `warning` (Amber) |
| **Negative / Alerts** | `rejected`, `unpaid`, `overdue`, `absent` | `danger` (Crimson) |
| **Neutral / Informational** | `inactive`, `draft` | `neutral` (Slate) |

```jsx
import { StatusBadge } from '@/components/ui';

<StatusBadge status="paid" />
<StatusBadge status="overdue" />
<StatusBadge status="in_progress" />
```

---

### 2.4 Data Presentation Primitives

#### `DataTable`
High-density responsive data table with declarative column definitions, sort indicators, multi-row selection, select-all, pagination, and zero-state rendering.

```jsx
import { DataTable } from '@/components/ui';

const columns = [
  { key: 'rollNo', label: 'Roll No', sortable: true },
  { key: 'name', label: 'Student Name', sortable: true },
  { key: 'branch', label: 'Stream' },
  { key: 'status', label: 'Status', render: (val) => <StatusBadge status={val} /> },
];

<DataTable
  columns={columns}
  data={students}
  selectable
  selectedIds={selectedRows}
  onSelectRow={handleSelectRow}
  onSelectAll={handleSelectAll}
  pageSize={10}
/>
```

#### `ProfileCard`
Academic identity presentation component for students, faculty members, and administrative staff displaying avatars, stream tags, key metrics (attendance, roll no, department), and direct quick actions.

#### `KeyValueList`
Standardized two-column definition list (`<dl>`, `<dt>`, `<dd>`) for student admission applications, fee receipts, and academic transcripts.

#### `ProgressBar` & `CircularProgress`
Visual indicators for syllabus completion, attendance thresholds, and storage quotas with automatic threshold color shifting (Danger < 75% for mandatory attendance, Warning 75-85%, Success > 85%).

#### `AvatarGroup`
Overlapping stacked avatars with configurable maximum visible limit and `+N` excess count badge.

---

### 2.5 Filter Architecture & Dropdowns

- **`FilterChips`**: Interactive active filter pills with individual removal and "Clear all" triggers.
- **`FilterPanel`**: Collapsible drawer/card for complex faceted search (Stream, Year, Gender, Section, Fee Status).
- **`DateRangeFilter`**: Start date & end date picker pair for attendance logs and fee collection reports.
- **`ActionMenu`**: Accessible three-dot menu dropdown (`...`) with icon support, destructive action styling, and outside-click dismiss.

---

### 2.6 Notification System (`ToastProvider` & `useToast`)

A decoupled, floating notification container supporting 4 variants (`success`, `error`, `warning`, `info`) with auto-dismissal (default 4000ms), manual close action, and pause on hover.

```jsx
import { useToast } from '@/hooks';

function StudentRegister() {
  const toast = useToast();

  const handleSave = () => {
    toast.success('Student profile created successfully', 'Admission Confirmed');
  };
}
```

---

## 3. Interactive Component Preview Lab

Access the live interactive component showcase in the browser at:
**`/development/components`**

The laboratory demonstrates:
1. Complete student registration form with live real-time validation and error state handling.
2. 16-State status badge matrix.
3. Interactive multi-select and drag-and-drop file upload.
4. Data table with sorting, row selection, pagination, and action menus.
5. Toast trigger test buttons.
6. Progress indicators and profile cards.
