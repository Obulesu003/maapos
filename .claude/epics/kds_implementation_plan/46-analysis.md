---
issue: 46
epic: kds_implementation_plan
analyzed: 2026-02-15T13:14:20Z
approach: single-stream
---

# Issue #46 Analysis: Alert System & Report Generation

## Approach
Single agent implementation - alerts + report exports.

## Stream A: Alerts & Reports Implementation

### Scope
- Configurable alert thresholds (TAT, efficiency, queue depth)
- Multi-channel notifications (toast, email)
- Alert history tracking
- PDF export with charts
- Excel export with multiple sheets
- Scheduled daily reports

### Files to Create
- `migrations/add_alert_system.sql` - Alert tables
- `supabase/functions/check_alerts.sql` - Alert trigger logic
- `app/lib/notifications.ts` - Notification service
- `app/lib/report-generator.ts` - PDF/Excel generation
- `supabase/functions/send-scheduled-reports/index.ts` - Daily reports

### Files to Modify
- `app/kds-manage/page.tsx` - Add alert configuration tab
- Analytics page - Add export buttons

### Dependencies
- Task #45 (Analytics) should be done first, but can work in parallel
- jsPDF and xlsx libraries to be installed
- Email service configured
- pg_cron for scheduling

### Estimated Effort
12 hours (3h alerts + 2h config UI + 2h notifications + 3h exports + 2h scheduling)

### Success Criteria
- Alert thresholds configurable
- Alerts trigger correctly
- Toast notifications show
- Email alerts sent <1min
- PDF export with charts
- Excel export multi-sheet
- Daily reports scheduled

## Coordination
Depends on Task #45 analytics data, but can build infrastructure in parallel
