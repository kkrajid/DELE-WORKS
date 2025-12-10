# Frontend Project Structure

## Overview
This frontend application follows a **feature-based modular architecture** with code splitting for optimal performance.

## Directory Structure

```
src/
├── features/              # Feature-based modules (domain-driven)
│   ├── agile/            # Agile/Scrum features (Epics & Sprints)
│   │   ├── epics/
│   │   │   ├── EpicCard.jsx
│   │   │   ├── EpicForm.jsx
│   │   │   └── index.js
│   │   └── sprints/
│   │       ├── SprintCard.jsx
│   │       ├── SprintForm.jsx
│   │       └── index.js
│   ├── auth/             # Authentication features
│   ├── dashboard/        # Dashboard components
│   ├── projects/         # Project management
│   ├── tasks/            # Task management
│   ├── users/            # User management
│   └── reports/          # Reporting features
│
├── shared/               # Shared/reusable code
│   ├── components/        # Reusable UI components
│   │   ├── ConfirmDialog.jsx
│   │   ├── LoadingSpinner.jsx
│   │   ├── MultiSelect.jsx
│   │   └── index.js
│   ├── hooks/            # Custom React hooks
│   ├── utils/            # Utility functions
│   │   ├── auth.js       # Authentication utilities
│   │   └── index.js
│   └── constants/         # Constants and configuration
│       ├── navigation.js
│       └── index.js
│
├── components/            # Legacy components (to be migrated)
│   ├── Layout.jsx
│   ├── Sidebar.jsx
│   ├── Header.jsx
│   └── ...
│
├── pages/                # Route pages (lazy loaded)
│   ├── Login.jsx
│   ├── Register.jsx
│   ├── DashboardPage.jsx
│   ├── ProjectsPage.jsx
│   ├── EpicsPage.jsx
│   └── ...
│
├── services/             # API services
│   ├── api.js            # Main API service
│   └── userService.js    # User-specific services
│
└── App.jsx               # Main app with lazy loading
```

## Key Principles

### 1. Feature-Based Organization
- Each feature is self-contained in its own directory
- Features can be easily added, removed, or modified independently
- Related components, hooks, and utilities are grouped together

### 2. Code Splitting
- All route pages are lazy-loaded using `React.lazy()`
- Reduces initial bundle size
- Improves page load performance

### 3. Shared Resources
- Reusable components in `shared/components/`
- Common utilities in `shared/utils/`
- Constants and configuration in `shared/constants/`

### 4. Clean Imports
- Use index.js files for clean barrel exports
- Import from feature modules: `import { EpicCard } from '../features/agile/epics'`
- Import shared resources: `import { ConfirmDialog } from '../shared/components'`

## Migration Notes

### Removed "jira" Keyword
- ✅ `components/jira/` → `features/agile/epics/` and `features/agile/sprints/`
- ✅ All imports updated to use new paths
- ✅ No "jira" references remain in codebase

### Updated Imports
- ✅ `utils/auth` → `shared/utils/auth`
- ✅ `lib/constants/navigation` → `shared/constants/navigation`
- ✅ `components/ConfirmDialog` → `shared/components`
- ✅ `components/MultiSelect` → `shared/components`
- ✅ `components/jira/*` → `features/agile/*`

## Code Splitting Implementation

All pages are lazy-loaded in `App.jsx`:

```javascript
const DashboardPage = lazy(() => import("./pages/DashboardPage"))
const ProjectsPage = lazy(() => import("./pages/ProjectsPage"))
// ... etc
```

This ensures:
- Smaller initial bundle
- Faster initial page load
- Better user experience
- Automatic code splitting by route

## Next Steps (Optional)

1. **Migrate remaining components** to feature-based structure
2. **Create custom hooks** in `shared/hooks/` for common patterns
3. **Add feature-specific services** in respective feature folders
4. **Implement error boundaries** for better error handling
5. **Add unit tests** for shared components and utilities





