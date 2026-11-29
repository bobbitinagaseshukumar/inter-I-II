# Global Search, Command Palette, Navigation & User Experience Architecture
## Stage 02 — Part 05 Documentation

This document describes the search, command execution, notification center, quick action, and keyboard navigation architecture engineered for the **College Management & Student Portal System**.

---

## 1. Architectural Strategy & Interaction Paradigm

The navigation interaction suite provides seamless, keyboard-first navigation suitable for high-frequency academic administration.

### Core Interaction Primitives:
1. **Global Search Omnibar (`/` shortcut)**: Modal overlay capable of querying student rosters, faculty directories, parent details, syllabus manuals, and official announcements with category filtering and keyboard arrow selection.
2. **Productivity Command Palette (`Ctrl+K` / `Cmd+K`)**: Fast command shell that executes administrative workflows, jumps directly to any view, or initiates 1-click actions.
3. **Dedicated Keyboard Shortcut Hook (`useKeyboardShortcut`)**: Handles cross-platform modifier mapping (Meta/Cmd on macOS vs Ctrl on Windows/Linux) and suppresses hotkeys while active inside form inputs (`input`, `textarea`, `select`, `contenteditable`).
4. **Interactive Notification Center (`NotificationCenter`)**: Dropdown panel categorizing unread academic, attendance, fee, and examination alerts with mark-read, mark-all, and dismiss actions.
5. **Quick Action Launcher (`QuickActionCard`, `QuickActionGrid`)**: Dashboard grid for one-click administrative triggers (Mark Attendance, Enroll Student, Record Fees, Publish Circular).
6. **Fast Navigation Shortcuts (`QuickAccessBar`)**: Recently opened views and pinned favorites for convenient recall.

---

## 2. Keyboard Navigation Reference

| Shortcut | Action Description | Target Component |
| :--- | :--- | :--- |
| `Ctrl + K` or `Cmd + K` | Opens the Productivity Command Palette | `CommandPalette.jsx` |
| `/` (Slash) | Opens the Global Search Omnibar | `GlobalSearchModal.jsx` |
| `Escape` (ESC) | Closes active search overlay, command palette, or notification drawer | All Overlays |
| `Arrow Down (↓)` | Navigates down through search results or command list | Modal Overlays |
| `Arrow Up (↑)` | Navigates up through search results or command list | Modal Overlays |
| `Enter (↵)` | Executes selected command or navigates to selected search record | Modal Overlays |

---

## 3. Data Boundaries & Sample Separation

In compliance with Stage 02 architectural isolation requirements:
- Search records, notifications, and commands reside in **`client/src/data/mockSearchData.js`**.
- No production database queries, live emails, or push notifications are executed.
- All actions feature non-destructive state changes with toast notifications.

---

## 4. Interactive Preview Lab

Access the live interaction preview lab at:
**`/development/search-navigation`**
Demonstrates:
- Live Global Search modal with real-time query filtering.
- Command Palette with grouped command execution.
- Categorized notification center drawer.
- Quick action cards and live interaction inspector.
