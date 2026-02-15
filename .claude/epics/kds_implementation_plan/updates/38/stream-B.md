---
issue: 38
stream: Auth System Enhancement
agent: general-purpose
started: 2026-02-15T11:14:33Z
status: completed
completed: 2026-02-15T11:18:10Z
---

# Stream B: Auth System Enhancement

## Scope
- Extend AuthContext with outlet support
- Add outlet selector to login UI
- Store outlet selection in localStorage
- Create helper function `getOutletIdFromAuth()`

## Files
- apps/web_dashboard/app/lib/auth-context.tsx
- apps/web_dashboard/app/login/page.tsx

## Progress
- Starting auth system enhancement
- Database migration (Stream A) completed

## Completed Tasks

### 1. Extended AuthContext (auth-context.tsx)
- Added `currentOutlet: { id: string; name: string } | null` to AuthContextType
- Added `setCurrentOutlet: (outlet: { id: string; name: string }) => void` function
- Modified AuthProvider to manage outlet state
- Store/retrieve outlet from localStorage with key `maa_current_outlet`
- Updated logout to clear outlet selection
- Created `getOutletIdFromAuth()` helper function for other components to use

### 2. Updated Login Page (login/page.tsx)
- Added outlet selector UI after successful authentication
- Fetches available outlets from Supabase `outlets` table
- Auto-selects outlet if user has only 1 outlet
- Shows dropdown selection if multiple outlets available
- Stores selected outlet before redirecting to dashboard
- Added Building2 icon for outlet selector
- Integrated with useAuth hook to call setCurrentOutlet

## Implementation Details

### Auth Context Changes
- `currentOutlet` state persists across page refreshes via localStorage
- Helper function `getOutletIdFromAuth()` can be called from anywhere (SSR-safe)
- Outlet is cleared on logout for security

### Login Flow
1. User enters credentials
2. Credentials validated via existing login API
3. Outlets fetched from database
4. If 1 outlet: auto-selected
5. If multiple: user selects from dropdown
6. Outlet stored in AuthContext and localStorage
7. User redirected based on role

### Backward Compatibility
- All existing auth functionality preserved
- New fields are optional/nullable
- Graceful handling if outlets table is empty

## Notes
- Other streams (C, D, E) can now use `getOutletIdFromAuth()` to get the selected outlet ID
- The helper function is SSR-safe (checks for window object)
- If no outlet is selected, function returns null
- Future enhancement: Could add outlet switching in user menu/settings
