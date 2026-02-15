# Azure Backend Removal Plan

## Phase 1: Backup & Remove Backend Directory

### Step 1.1: Create Backup (Optional)
```bash
# Create backup of backend directory
tar -czf backend-backup-$(date +%Y%m%d).tar.gz backend/

# Or move to archive
mkdir -p .archive
mv backend/ .archive/backend-$(date +%Y%m%d)/
```

### Step 1.2: Delete Backend Directory
```bash
# Safe deletion
rm -rf backend/
```

**Files to be removed:**
- All Azure Functions code (109 files)
- Azure deployment scripts (.bat files)
- host.json, local.settings.json
- Package files with Azure dependencies

**Impact:** ✅ None - web_dashboard has zero dependency on backend

---

## Phase 2: Migrate Orders Page to Supabase Realtime

### Step 2.1: Update orders/page.tsx

**BEFORE (socket.io):**
```typescript
import { io, Socket } from 'socket.io-client';

const socket = io(SOCKET_URL, {
  auth: { token: token || '' },
  transports: ['websocket', 'polling'],
});

socket.on('kds:order_complete', (data: { orderId: string }) => {
  setReadyOrderIds(prev => new Set(prev).add(data.orderId));
  setOrders(prev => prev.map(o =>
    o.id === data.orderId ? { ...o, status: 'ready' } : o
  ));
});
```

**AFTER (Supabase Realtime):**
```typescript
import { supabase } from '../../lib/supabaseClient';

// Subscribe to order_items status changes
const channel = supabase
  .channel('order_updates')
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'order_items',
      filter: 'kds_status=eq.ready'
    },
    (payload) => {
      const orderId = payload.new.order_id;
      setReadyOrderIds(prev => new Set(prev).add(orderId));
      setOrders(prev => prev.map(o =>
        o.id === orderId ? { ...o, status: 'ready' } : o
      ));
    }
  )
  .subscribe();

return () => {
  supabase.removeChannel(channel);
};
```

### Step 2.2: Remove socket.io-client Dependency
```bash
cd apps/web_dashboard
npm uninstall socket.io-client
```

---

## Phase 3: Clean Up Unused Files

### Step 3.1: Delete Mock WebSocket Context
```bash
rm apps/web_dashboard/app/lib/websocket-context.tsx
```

### Step 3.2: Remove Environment Variables
Remove from `.env.local`:
```bash
# ❌ Remove this
NEXT_PUBLIC_API_URL=http://localhost:7071
```

### Step 3.3: Clean Up Root Files
```bash
# Remove Azure-specific documentation
rm docs/SETUP-azure-creds.md

# Remove deployment scripts (if any)
rm deploy*.bat 2>/dev/null || true
```

---

## Phase 4: Update Documentation

### Step 4.1: Update README.md
Replace Azure backend references with:
```markdown
## Architecture

- **Frontend**: Next.js 14 (Vercel deployment)
- **Database**: Supabase (PostgreSQL + Realtime)
- **Authentication**: Supabase Auth
- **Storage**: Supabase Storage
- **Real-time**: Supabase Realtime subscriptions
```

### Step 4.2: Update Deployment Guide
Create `VERCEL_DEPLOYMENT.md`:
```markdown
# Vercel Deployment Guide

## Prerequisites
1. Vercel account
2. Supabase project

## Environment Variables
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

## Deploy
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
cd apps/web_dashboard
vercel --prod
```
```

---

## Database Changes Required

### ✅ **NO DATABASE CHANGES NEEDED!**

**Why?**
- All KDS features already use Supabase
- Migrations are in `apps/web_dashboard/migrations/`
- No Azure-specific database dependencies

**Existing Supabase Features:**
- ✅ RLS policies for multi-tenancy
- ✅ Realtime subscriptions for KDS
- ✅ RPC functions for analytics/alerts
- ✅ Storage buckets for photos/recipes
- ✅ Triggers for auto-calculations

---

## Verification Checklist

After removal, verify:

### 1. Build Success
```bash
cd apps/web_dashboard
npm run build
```

### 2. No Azure Imports
```bash
# Should return empty
grep -r "@azure" apps/web_dashboard/
grep -r "socket.io-client" apps/web_dashboard/
```

### 3. Environment Variables
```bash
# Check .env.local has only Supabase vars
cat apps/web_dashboard/.env.local
```

### 4. Features Still Work
- [ ] Login/Authentication
- [ ] POS ordering
- [ ] KDS display (realtime updates)
- [ ] Order history (after migration)
- [ ] Analytics dashboard
- [ ] Inventory management

---

## Rollback Plan (If Needed)

If something breaks:

```bash
# Restore backend from backup
tar -xzf backend-backup-*.tar.gz

# Reinstall socket.io
cd apps/web_dashboard
npm install socket.io-client@^4.8.3

# Revert orders/page.tsx from git
git checkout HEAD -- app/(authenticated)/orders/page.tsx
```

---

## Timeline

- **Phase 1**: 5 minutes (delete backend)
- **Phase 2**: 30 minutes (migrate orders page)
- **Phase 3**: 10 minutes (cleanup)
- **Phase 4**: 15 minutes (documentation)

**Total**: ~1 hour

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Build fails | Low | Medium | Test build before removal |
| Orders page breaks | Medium | Low | Simple Realtime migration |
| Missing functionality | Low | Low | Backend was unused |
| Deployment issues | Low | Low | Vercel auto-detects Next.js |

---

## Benefits After Removal

1. ✅ **Simpler architecture** - Single deployment (Vercel)
2. ✅ **Faster builds** - No backend compilation
3. ✅ **Lower costs** - No Azure Functions runtime
4. ✅ **Better performance** - Direct Supabase connection
5. ✅ **Easier maintenance** - One codebase
6. ✅ **Reduced dependencies** - 3 fewer npm packages

---

## Post-Removal File Structure

```
maa/
├── apps/
│   └── web_dashboard/          # Next.js app (Vercel)
│       ├── app/                # Pages & components
│       ├── migrations/         # Supabase migrations
│       └── package.json        # No Azure deps
├── migrations/                 # Root migrations (if any)
├── docs/                       # Documentation
└── README.md                   # Updated architecture
```

---

## Questions to Confirm

Before proceeding, confirm:

1. **Is the backend directory currently deployed anywhere?**
   - If YES → Decommission Azure resources first
   - If NO → Safe to delete immediately

2. **Are there any mobile apps using the backend?**
   - Check `apps/mobile_pos/` for backend connections
   - If YES → Migrate mobile to Supabase too

3. **Do you have database backups?**
   - Supabase automatic backups enabled?
   - Manual backup before major changes

---

## Ready to Proceed?

Run this command to start Phase 1:
```bash
# Dry run - shows what will be deleted
find backend/ -type f | head -20

# Actual deletion (after confirmation)
rm -rf backend/
```
