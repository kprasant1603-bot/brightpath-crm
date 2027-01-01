# Phase 9: Role-scoped dashboard

The roadmap calls this work Phase 9; it was implemented on the `phase-8-dashboard` branch.

## Scope and data rules

The Overview dashboard reads data with the signed-in user's normal Supabase client and RLS policies. It does not use an aggregate view or function. Archived leads are excluded from every lead count, recent-lead result, source bucket, and follow-up result for every role. This keeps manager/admin totals aligned with the default unfiltered Leads list, which also excludes archived leads. Counsellors additionally see only leads they created or are assigned, as enforced by RLS.

- Total leads is an exact-count query. Stage counts are one exact-count query per stage; New and Enrolled tiles reuse those results. On a fixed dataset, all seven stage counts must sum to Total.
- Conversion rate is Enrolled divided by Total, displayed to one decimal place. An empty denominator displays a dash.
- Source buckets include every source visible to the caller, `No source` (`source_id IS NULL`), and `Other or unavailable source` (`source_id IS NOT NULL` and `source_id` not in the caller-visible source list). The last bucket includes references to hidden or otherwise unavailable sources. With an empty visible-source list, it counts all non-null source IDs. The buckets are checked against Total before display.
- To keep source fan-out bounded, the lookup reads at most 51 sources. More than 50 visible sources makes the source summary show an error rather than an incomplete set of buckets.
- Overdue means a pending follow-up whose `due_at` is strictly earlier than the browser's captured current instant and whose parent lead is not archived. Upcoming means pending, due at or after that same captured instant, with a non-archived parent.
- Overdue and upcoming follow-up queries use an inner join to the lead and filter its `archived_at` column. The join and head-count shape are supported by the generated relationship types. Both the follow-up policy and lead policy remain in force; the query does not bypass RLS.
- Recent leads sort by `created_at DESC, id DESC` and are limited to five. Upcoming follow-ups sort by `due_at ASC, id ASC` and are limited to five. Each item links to its lead detail page.
- Independent totals, stage counts, source summary, overdue count, recent leads, and upcoming follow-ups load in parallel. Errors are reported per tile or section and are never displayed as zero.
- The dashboard does not poll. `Updated at` changes when the current refresh's requests have settled; the Refresh button starts another set of queries.

## Clock and display behavior

Overdue and upcoming boundaries use the browser's current clock at the beginning of a dashboard refresh. That instant is converted to ISO UTC for database comparisons. Due dates and update times are formatted with the browser's locale and local timezone using the same medium-date/short-time format as lead details. There is no configured business timezone, so users whose device clock or timezone is inaccurate may see an incorrect overdue boundary or local display.

## Manual reconciliation

Use fictional/non-sensitive test records and verify with each role:

1. Sign in as a counsellor and confirm the scope line says `Showing: leads you created or are assigned`. Sign in as a manager and as an admin and confirm it says `Showing: all active leads`.
2. On Overview, compare Total leads with the Leads page with no filters. Both use the same account and exclude archived leads.
3. Compare each dashboard stage row to the Leads page filtered to that stage. The sum of all stage rows should equal Total.
4. Compare the source rows, `No source`, and `Other or unavailable source`; their sum should equal Total. Include a lead whose source is not visible to the current role, if available, and confirm it is counted as Other or unavailable rather than disclosed by name.
5. For managers/admins, include an archived lead and confirm it appears in neither dashboard lead totals nor stage/source summaries. Confirm follow-ups linked to it do not appear in overdue or upcoming.
6. For counsellors, verify the figures and rows exclude leads they neither created nor are assigned, including their follow-ups.
7. Create or identify pending follow-ups on either side of the browser's current time. Confirm past-due items increment Overdue, future/current items can appear in the upcoming list, and each row opens the correct lead. Complete, cancel, or reschedule a follow-up and use Refresh to confirm the values change.
8. Confirm a failed request is announced as an error and does not display a zero. Use Refresh and confirm `Updated at` changes; leave the page idle to verify there is no automatic polling.

## Deferred Tier B

Date-range filters, exports, per-counsellor performance tables, funnel conversion by stage, lost-reason breakdown, days-to-enrol, charts, reminders, calendar/agenda views, automatic follow-up creation, typed interaction logging, and new database objects remain deferred.
