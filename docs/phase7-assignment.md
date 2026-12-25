# Phase 7: Basic lead assignment

## Assignment rules

Managers and admins assign or reassign one lead through the existing
`assign_lead(p_lead_id, p_assignee_id)` RPC. The UI never directly updates
`leads.assigned_to`.

- The assignment dropdown lists active counsellors only.
- The assignee filter lists all counsellors, with inactive counsellors labelled
  `(Inactive)`.
- The filter supports all leads, unassigned leads, or one profile ID. It does
  not pass a magic string to a UUID column.
- Profiles without a display name are labelled `Unnamed counsellor`, never with
  a raw profile ID.
- The current assignee is disabled and labelled `(Current)`.
- Assignment controls are hidden on archived leads. This is a restore-first UI
  rule only; the existing database function itself does not reject archived
  leads.
- RPC failures are shown as `Lead could not be assigned. Try again.` Raw
  database error text is not displayed.
- The UI does not optimistically change assignment. It refreshes the list or
  detail only after the RPC succeeds.

## Assignment history

The Phase 3 trigger records assignment changes in
`lead_assignment_history`. Managers and admins receive read-only history entries
in the lead timeline. The lead detail loads no assignment-history rows for
counsellors.

## Manual verification

Use fictional leads and confirmed test-account roles.

1. As a manager or admin, open an unassigned lead and assign it to an active
   counsellor from the list. Verify the row refreshes and a history entry
   appears on detail.
2. Reassign the lead from detail to another active counsellor. Verify the
   previous/current labels and one assignment-history entry. Selecting the
   current assignee must be unavailable and must not write history.
3. Filter All, Unassigned, active counsellors and inactive counsellors.
   Confirm inactive counsellor labels in the filter and absence from the
   assignment dropdown.
4. Restore an archived lead before assigning it. Confirm no assignment control
   is shown while it remains archived.
5. As a counsellor, confirm no assignee filter, assignment dropdown or
   assignment-history entry is visible. Confirm the counsellor cannot access
   an archived or foreign lead. After reassignment, confirm the new assignee
   gains access and the old assignee loses access unless it created the lead.
