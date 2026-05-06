# Chess CRM - Agent Guidelines

## Project Overview

Monorepo with Express.js backend and React+TypeScript frontend. Multi-tenant CRM for chess academies with role-based access (Admin, Sales, Coach).

---

## Build Commands

### Frontend
```bash
cd frontend

# Development
npm run dev              # Start Vite dev server

# Build & Production
npm run build            # TypeScript + Vite build
npm run lint             # ESLint (check for errors first!)
npm run preview          # Preview production build
```

### Backend
```bash
cd backend

# Development  
npm run dev              # nodemon + ts-node (auto-restart)

# Build & Production
npm run build            # TypeScript compile to dist/
npm run start            # Run compiled JS from dist/
```

### Running a Single Test
```bash
# No test framework configured - would need to add Jest/Vitest
# Suggestion: Add Vitest for unit tests
```

---

## Code Style Guidelines

### TypeScript

- **Strict mode enabled** in both frontend and backend
- **Avoid `any`** - Use proper types or `unknown` with type guards
- Use interfaces for object shapes, types for unions/primitives
- Enable `strict: true` in tsconfig.json

### Frontend Patterns

#### React Components
```typescript
// Use React.FC with explicit props interface
interface ButtonProps {
  onClick: () => void;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary';
}

const Button: React.FC<ButtonProps> = ({ onClick, children, variant = 'primary' }) => {
  return <button onClick={onClick} className={variant}>{children}</button>;
};
```

#### Context Providers
- Export both Provider component AND custom hook
- Separate them into different files if lint warns about fast refresh
```typescript
// context/LeadContext.tsx - BAD (causes fast-refresh warning)
export const LeadProvider = ...
export const useLeads = ...

// Better - split into:
// context/LeadProvider.tsx
// context/useLeads.ts (or hooks/useLeads.ts)
```

#### Imports (Frontend)
```typescript
// 1. React imports
import React, { useState, useEffect } from 'react';

// 2. External libraries
import { useNavigate } from 'react-router-dom';
import { fetchWithAuth } from '../lib/api';

// 3. Internal components
import Layout from '../components/Layout';

// 4. Types
import type { Lead, LeadStage } from '../types';

// 5. Context hooks
import { useAuth } from '../context/AuthContext';
```

#### Tailwind CSS 4
```typescript
// Use @theme for custom values
@theme {
  --color-primary: hsl(var(--primary));
  --color-primary-foreground: hsl(var(--primary-foreground));
}

// Use hsl() for colors, not hex
<div className="bg-blue-600">...</div>
<div className="text-slate-900">...</div>
```

#### API Patterns
```typescript
// Always use fetchWithAuth wrapper
const data = await fetchWithAuth('/leads');

// POST
await fetchWithAuth('/leads', {
  method: 'POST',
  body: JSON.stringify({ name: 'value' })
});

// PUT
await fetchWithAuth(`/leads/${id}`, {
  method: 'PUT',
  body: JSON.stringify({ stage: 'NEW' })
});
```

### Backend Patterns

#### Express Routes
```typescript
import express, { Response } from 'express';
import { supabase } from '../config/supabase';
import { requireAuth } from '../middleware/auth';
import { TenantRequest } from '../middleware/tenant';
import { sendSuccess, sendError } from '../utils/response';

const router = express.Router();

// Use TenantRequest for tenant isolation
router.get('/', requireAuth, async (req: TenantRequest, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .eq('academy_id', req.academyId);
    
    if (error) throw error;
    
    sendSuccess(res, data);
  } catch (err: any) {
    console.error('[Leads GET]', err);
    sendError(res, err.message);
  }
});
```

#### Middleware Order
```
1. cors
2. express.json()
3. tenantMiddleware (optional - now mostly in requireAuth)
4. requireAuth
5. route handlers
```

#### Response Helpers
```typescript
// Always use these helpers
sendSuccess(res, data, 'Message here');
sendError(res, 'Error message', 400);
```

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Files | kebab-case | `lead-context.tsx`, `auth-middleware.ts` |
| Components | PascalCase | `AddLeadModal.tsx`, `KanbanBoard.tsx` |
| Functions | camelCase | `fetchLeads()`, `mapBackendToLead()` |
| Interfaces | PascalCase | `LeadContextType`, `AcademyInfo` |
| Types | PascalCase | `LeadStage`, `Role` |
| Constants | UPPER_SNAKE | `STAGE_MAP`, `API_URL` |
| CSS Classes | kebab-case | Tailwind classes |

### Error Handling

```typescript
// Frontend
try {
  await fetchWithAuth('/endpoint');
} catch (err: unknown) {
  if (err instanceof Error) {
    console.error(err.message);
  }
  // Show user-friendly error
}

// Backend
try {
  // operation
} catch (err: any) {
  console.error('[Route Name]', err);
  sendError(res, err.message || 'Internal error');
}
```

---

## Architecture Notes

### Multi-Tenancy
- Academy ID stored in `user.user_metadata.academy_id` or `app_metadata.academy_id`
- All Supabase queries MUST filter by `academy_id`
- TenantRequest interface provides `academyId` property

### Role-Based Access
- Roles: `Admin`, `Sales`, `Coach`
- ProtectedRoute component handles frontend role checks
- Backend uses `requireRole()` middleware

### Key Files
- `frontend/src/lib/api.ts` - Authenticated fetch wrapper
- `frontend/src/context/AuthContext.tsx` - Auth + academy state
- `backend/src/middleware/auth.ts` - Token validation + tenant extraction
- `backend/src/routes/*.ts` - API endpoints

---

## Current Lint Issues (106 errors)

The codebase has these lint violations to fix:

1. **90+ `any` types** - Replace with proper types
2. **5 unused variables** - Remove or use them
3. **5 missing useEffect dependencies** - Add to dependency array
4. **2 setState in useEffect** - Refactor to use initialization or callbacks
5. **3 fast-refresh warnings** - Split context exports

Run `npm run lint` in frontend to see all issues.

---

## Database

PostgreSQL via Supabase. Key tables:
- `academies` - Multi-tenant organizations
- `leads` - Lead pipeline
- `students` - Enrolled students
- `batches` - Class batches
- `coaches` - Staff
- `payments` - Payment records
- `attendance` - Student attendance
