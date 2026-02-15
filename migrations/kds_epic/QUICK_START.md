# 🚀 Quick Start - Run All Migrations

## Simple 3-Step Process

### Step 1: Open Supabase SQL Editor
Go to: **https://app.supabase.com/project/_/sql**

(Replace `_` with your project ID, or just go to app.supabase.com and navigate to SQL Editor)

### Step 2: Copy Migration File
Open the file: `all-migrations-combined.sql` in this folder

**Or run this command:**
```bash
# Windows
type all-migrations-combined.sql | clip

# Mac/Linux
cat all-migrations-combined.sql | pbcopy
```

### Step 3: Paste and Run
1. Paste into Supabase SQL Editor
2. Click **"Run"** button (or press `Ctrl+Enter`)
3. Wait 30-60 seconds for completion

## ✅ Verification

After running, verify with this query:
```sql
-- Check if tables were created
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'order_events',
    'order_comments',
    'alert_configs',
    'alert_events',
    'prep_time_history',
    'kitchen_staff'
  );
```

You should see 6 tables returned.

## 📊 What You Get

After running these migrations, you'll have:

### Database Tables
- ✅ `order_events` - Audit logging
- ✅ `order_comments` - Team communication
- ✅ `alert_configs` - Alert thresholds
- ✅ `alert_events` - Alert history
- ✅ `prep_time_history` - Time tracking
- ✅ `kitchen_staff` - Staff management

### Database Views
- ✅ `kitchen_staff_performance` - Real-time performance
- ✅ `kitchen_staff_weekly_summary` - Weekly trends

### RPC Functions (18 total)
- ✅ `get_kds_history()` - Order history
- ✅ `recall_kds_order()` - Recall orders
- ✅ `toggle_order_rush()` - Rush toggle
- ✅ `get_order_comments()` - Get comments
- ✅ `add_order_comment()` - Add comment
- ✅ `batch_bump_orders()` - Batch operations
- ✅ `get_kds_analytics()` - Analytics dashboard
- ✅ `check_alerts()` - Alert monitoring
- ✅ `get_recent_alerts()` - Alert history
- ✅ `get_prep_time_estimate()` - Prep predictions
- ✅ `get_prep_time_trends()` - Time trends
- ✅ `verify_kitchen_staff_pin()` - Staff login
- ✅ `get_kitchen_staff_leaderboard()` - Rankings
- ✅ `get_staff_performance()` - Performance details

### Database Triggers
- ✅ Auto-priority calculation
- ✅ Auto prep-time recording
- ✅ Auto inventory logging

### Indexes & RLS Policies
- ✅ 25+ performance indexes
- ✅ 20+ RLS security policies

## 🔧 Troubleshooting

### Error: "relation already exists"
**Solution:** This is OK! It means the table already exists. The migration uses `IF NOT EXISTS` so it won't duplicate.

### Error: "permission denied"
**Solution:** Make sure you're logged into Supabase with proper permissions. You need to be a project owner or have database admin rights.

### Error: "syntax error"
**Solution:** Make sure you copied the ENTIRE file, including the header comments.

### Migration takes > 2 minutes
**Solution:** Check the Supabase dashboard for any errors. Large databases may take longer.

## 📝 Next Steps

After successful migration:

1. **Test the features:**
   - Go to your web dashboard
   - Try the KDS display
   - Test order recall
   - Check analytics

2. **Deploy to production:**
   ```bash
   cd apps/web_dashboard
   vercel --prod
   ```

3. **Monitor performance:**
   - Check Supabase logs
   - Monitor RPC function performance
   - Review RLS policy hits

## 🆘 Need Help?

If you encounter issues:
1. Check the error message in Supabase SQL Editor
2. Review the migration file for the specific error line
3. Each migration has a rollback section (commented out) if needed
4. Contact support with the specific error message

## 📚 Documentation

For detailed information on each feature:
- See `00_README.md` for migration details
- See individual migration files for specific features
- See your web dashboard code for usage examples
