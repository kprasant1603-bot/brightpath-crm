# Phase 6: Lead details, timeline and follow-ups

## Timeline and permissions

The detail view reads up to the latest 50 rows for each of follow-ups, notes,
activities and `lead_status_history`. Each source is requested newest-first by
its timestamp and then `id`; the combined timeline is shown oldest-to-newest,
ordered by timestamp and then `id`. Stage-history entries are read-only and
labelled **Stage change**. Notes and activities have separate labels. Follow-up
timeline entries represent their current record state, not an audit of every
change.

The Phase 3 child-row policies use visibility of the associated lead:

- Counsellors cannot read or insert child rows for archived leads because RLS
  hides the parent lead from them.
- Managers and admins can read and insert these child rows for archived leads
  because they can read the archived parent lead.
- Follow-ups are updateable by active users who can access the parent lead.
- Notes and activities have no client UPDATE or DELETE grants.

The UI follows these policy results: it offers no add actions for a counsellor
on an archived lead, while managers and admins may add entries there. The
database remains the access-control authority.

## Follow-up date and time

The date-time control accepts the user's browser-local time. The application
converts that local value to an ISO timestamp using the browser's current
timezone offset before saving it. When shown again, the timestamp is rendered
in the viewing browser's local timezone. Consequently, users in different
timezones may see different local clock times for the same stored timestamp.

An outcome is not requested when creating a follow-up. Completing one requires
an outcome in the UI. The Phase 3 trigger sets `completed_at` and increments
`reschedule_count` only when `due_at` changes. Follow-up edits submit only
changed fields; changing a title alone does not submit `due_at` and therefore
does not increment the reschedule count.

## Manual verification

Use the development project and fictional records only. Confirm each test
account's profile role before testing because recreated auth users default to
counsellor.

1. As a counsellor, open a lead created by or assigned to that account. Add a
   note, activity and follow-up; confirm each appears in the timeline. Open a
   lead outside the counsellor's visibility and an archived lead by direct URL;
   both must be unavailable. No note/activity edit or delete action should be
   present.
2. As a manager and then an admin, open leads owned by different users,
   including an archived lead. Confirm the stage-change, note and activity
   labels, and add entries to an archived lead to verify the existing policies
   permit it.
3. Create a follow-up without an outcome. Edit only its title and save. In the
   Supabase SQL Editor, check the fictional row:

   ```sql
   select id, title, due_at, reschedule_count
   from public.follow_ups
   where id = '<fictional-follow-up-id>';
   ```

   Confirm the title changed while `due_at` and `reschedule_count` stayed the
   same. Change the due date and save; then confirm `reschedule_count`
   increments once. Complete the follow-up with an outcome and verify
   `completed_at`; cancel a different pending follow-up.
4. Enter a due time and verify it is displayed as that local time in the same
   browser. If checking from another timezone, expect the displayed clock time
   to differ while the timestamp represents the same instant.

Replace the example ID with the actual fictional test row ID. Do not query or
include real lead data in screenshots, logs or test reports.
