# BrightPath CRM — Amended Project Plan

## Purpose and source

This plan follows the available [BrightPath_CRM_Full_Master_Build_Prompt.docx](./BrightPath_CRM_Full_Master_Build_Prompt.docx) and the approved project addendum documented in [docs/spec-addendum.md](./docs/spec-addendum.md). The separately named Antigravity document was not present when this plan was prepared.

The MVP is a focused CRM for a fictional coaching institute. Use fictional records only. Do not build an LMS, fees/ERP, messaging integrations, or other excluded product areas in this workshop.

## Current repository and Phase 1 baseline

- Phase 0 preflight is complete. `plan.md` and `docs/spec-addendum.md` were created, approved, and committed separately.
- Phase 1 shell is implemented and committed locally (`bf86fd8 Phase 1: foundation and visual shell`). The Phase 1/2 Vercel preview was manually retested by the user on 2026-10-30; desktop landing/navigation, repeated route refreshes, browser Back/Forward, and mobile fit/usability were reported **PASS**. No 404s or errors were reported.
- Phase 3 product decisions are resolved as recorded in **Decisions resolved before Phase 3 migration** below.
- React + Vite shell with branded Overview, Leads, Follow-ups, Reports, and Settings views, desktop sidebar, responsive mobile navigation, preview/empty states, and reduced-motion styling.
- Phase 2 baseline hardening is complete: application sources are strict TypeScript/TSX with URL-backed routes; CRM UI data workflows remain unimplemented. The `phase-2-baseline-hardening` branch was merged to `main` and deleted. Phase 3 was merged to `main` via PR #2 and the `phase-3-database-design` branch was deleted; its migration was manually applied to the `brightpath-crm-dev` project on 2026-11-02.
- `package.json` provides `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run preview`. Router, TypeScript, and focused Vitest/Testing Library dependencies have been added.
- A local `.env` exists with the required `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` names; values were never read. A development Supabase project exists; production Supabase is not created.
- `.gitignore` excludes `.env` and permits `.env.example`.
- Phase 1 and planning commits are present. The original and v2 master DOCX files are user-owned references; do not modify or commit them.
- Local Phase 2 type-check, lint, test, build, and route/refresh/browser checks pass. GitHub CI was reported by the user as **PASS** (completed in 13 seconds). Live preview verification is user-reported as above; keyboard navigation, 320px width, reduced-motion behavior on the live URL, and other unreported checks remain unverified.
- Phase 3 status (user-confirmed, 2026-11-02): the migration was applied manually in the `brightpath-crm-dev` Supabase SQL Editor; 12 tables were created, RLS is enabled on all 12, and `anon` has no table privileges and cannot execute any migration function. The Supabase Security Advisor reported 0 errors, 9 warnings, and 2 info suggestions not yet reviewed. The warnings include signed-in execution of SECURITY DEFINER functions as designed and Supabase-provided `rls_auto_enable`, which is not part of this migration and must be reviewed before production.
- The user-confirmed `supabase/tests/phase3_tier_a_rls.sql` run completed without error after removing `stage_code` from the manager/admin insert tests; the transaction rolled back and the user verified no fixture data remained.
- Phase 4 was merged to `main` via PR #3. It provides the public-key-only Supabase client, sign-in/sign-out, persisted sessions, and a profile gate that denies access for missing, inactive, or invalid-role profiles; the header shows the session email and role.
- Phase 4 status (user-confirmed): sign-in was verified locally and on the Vercel preview for admin, manager, and counsellor test accounts on the development project. An incorrect password returned only the generic sign-in message; the Supabase auth log showed HTTP 400, not a key error. `/leads` direct load and refresh passed on the preview for all three roles.
- Test-user note: recreating a test user resets its role to counsellor. Re-apply the role using the bootstrap SQL and verify it with the profiles query before each test round.
- Production Vercel currently uses the development Supabase project. Disabling open sign-ups in Supabase is **PENDING** (not yet done by the user). A separate production Supabase project remains to be created in Phase 10.
- Production URL sign-in: NOT RUN.
- Phase 5 was merged to `main` via PR #5. It includes a lead list with server-side pagination (default 25, maximum 100) and stable ordering by `created_at` then `id`; search; Source, Course and Stage filters; manager/admin-only assignee and Include archived controls; create/edit; stage changes with Lost reason; archive/restore through the existing RPC; and duplicate warnings (existence-only for counsellors/admins, owner name for managers).
- Phase 5 manual testing on the development project (user-confirmed): counsellor and manager lead visibility (counsellor sees only own leads), search, filters, create, duplicate warning, edit, Lost reason, pagination, and refresh. Admin Leads page load and correct controls were verified. On the Vercel preview, manager sign-in and Source/Course filtering were verified.
- Fictional seed leads, 60 bulk leads, and lookup rows (4 courses, 5 sources) were added in the development database only.
- Phase 5 NOT RUN: Kanban; duplicate linking; CSV import/export.
- Phase 5 carry-over checks now PASS on the development project and preview (user-confirmed): manager/admin archive, Include archived, and restore; counsellor has no archive controls and cannot see an archived lead; admin duplicate warning is existence-only with no owner name; counsellor on the Vercel preview sees only own leads, has no archive button or assignee filter, and `/leads` refresh works.
- Phase 6 was merged to `main` via PR #7. It adds lead detail, the timeline, follow-ups, notes, and activities. Manual counsellor, manager, and admin testing on the development project PASS: open from the lead list, direct URL, add note, add activity, no edit/delete controls for notes or activities, create/complete/cancel follow-ups with an outcome required on completion in the screen, stage-change timeline entries, and refresh.
- Phase 6 reschedule-count verification PASS: 0 initially, unchanged after a title-only edit, and 1 after a due-date change.
- Phase 6 manual archive/role checks PASS: managers and admins can add child records on archived leads; counsellors opening an archived or foreign lead see "This lead is unavailable or you do not have access".
- Phase 6 limits: the database does not enforce a completion outcome; no reschedule history is kept, only a count; notes and activities are insert-only; agenda, reminders, and typed interaction logging are not implemented.
- Phase-numbering note: `plan.md` lists follow-ups as Phase 8, but the work was implemented on branch `phase-6-followups` and merged as Phase 6.
- Phase 7 was merged to `main` via PR #10. It provides lead assignment and reassignment from the list and detail page, a server-side assignee filter, read-only assignment history, and newest-first timeline sorting.
- Phase 7 manual testing (user-confirmed): on the development project, manager, admin, and both counsellors passed assignment from list/detail; active-only assignment dropdown with current assignee disabled; typed server-side filter for All, Unassigned, and a specific counsellor; read-only newest-first Assignment change history; archived leads hiding assignment controls; refresh persistence; counsellor detail restrictions; updated visibility for a manager-created lead after reassignment; and retained creator visibility for a counsellor-created lead after reassignment. Vercel preview smoke tests passed for manager assignment/history and counsellor visibility/restrictions.
- Phase 7 NOT RUN live: inactive counsellor filter label (no inactive counsellor exists in dev); live RPC error-message mapping (covered by automated tests only); fallback label for an empty `display_name`; admin assignment on the Vercel preview.
- Phase 7 limits: `assign_lead` has no unassign operation and does not reject archived leads at the database level; the UI hides assignment controls for archived leads.
- Phase 8 branch (plan.md calls this Phase 9, Dashboard and basic reports) was merged to `main` via PR #12. It provides role-scoped dashboard KPIs for total leads, new leads, enrolled leads, conversion rate and overdue follow-ups; stage and source summaries; five recent leads; five upcoming follow-ups; a scope label; Updated at information; Refresh; exclusion of archived leads and their follow-ups for every role; and an em dash for conversion when there are no leads.
- Phase 8 manual testing (user-confirmed): on the development project, managers and admins showed Total 74 and overdue 7; counsellors showed Total 12 and overdue 4; stage and source counts summed to Total; a counsellor's deactivated source appeared under "Other or unavailable source" and returned by name when restored; archive isolation passed; a counsellor with no leads showed zeros and a dash; and SQL cross-checks matched. Vercel preview verification passed for manager and counsellor. An unplanned cosmetic commit for the per-session rotating quote in the auth context was merged in the same pull request.
- Phase 8 NOT RUN: failed-query error banner in a live browser; performance at 10,000 leads against the 3 second target; screen-reader behaviour of the tiles; admin on the Vercel preview.
- Known Phase 5 polish item: the duplicate "RELATIONSHIPS" heading on the Leads page is still present.
- Not tested: admin invitation or role-management UI, a separate production Supabase project, and email-based flows. Do not infer other passing results.
- Phase-numbering note: branch `phase-6-followups` corresponds to plan Phase 8, while branch `phase-8-dashboard` corresponds to plan Phase 9.
- Known residual risks: staff probing for known duplicate phone/email values is accepted; the `rls_auto_enable` Security Advisor warning remains to be reviewed before production; free-tier Supabase projects may pause after inactivity.

Recheck `git status --short` before every phase. Do not read, print, or paste `.env` or other secrets; if needed, inspect only presence and required variable names.

## Product scope and roles

### Roles

- **Admin:** controls account lifecycle and settings through server-side authorized operations.
- **Manager:** sees team pipeline and may assign/reassign and link duplicate leads.
- **Counsellor:** creates and manages leads they create or are assigned, and records interactions/follow-ups.

New users default to the least-privileged counsellor role. Users may not promote themselves or alter privileged roles through client-side requests.

### Proposed lead workflow

Stages proposed by the addendum: `New`, `Contacted`, `Counselling/Demo Done`, `Campus Visit`, `Applied`, `Enrolled`, `Lost`. `Enrolled` replaces `Converted`. Lost requires `lost_reason`; entering Enrolled records `enrolled_at`. Preserve every transition in `lead_status_history`.

Normalize phone to E.164 and email to lowercase for duplicate detection. Default phone entry to India (+91), while allowing another country code. Validate required name/phone, optional email, trim inputs, use lookup tables for course/source if approved, and prefer `archived_at` over destructive deletion.

### KPI definitions

- Total leads: leads accessible under the current user’s RLS scope.
- New leads: accessible leads at `New`.
- Enrolled leads/conversion: count accessible leads at `Enrolled` divided by accessible leads, with zero handled safely.
- Overdue: accessible follow-ups whose state is pending and `due_at` is before current time.
- Dashboard totals reconcile against the same accessible list/query definitions; never show invented values as live.

## Architecture

```text
Browser: React + TypeScript + Vite
  -> routes and feature UI
  -> typed validation and data-access/service layer
  -> one public Supabase client
  -> Supabase Auth + PostgreSQL protected by RLS
  -> narrowly authorized Edge Functions for public intake/admin operations

GitHub -> Vercel preview (development Supabase project) -> separately gated production release
```

Keep database calls outside large UI components. Keep all privileged credentials server-side. Add a Vercel SPA fallback when routes are introduced. Preserve Phase 1 styling and patterns; no additional styling framework.

Potential additions, each justified at its phase:

- `@supabase/supabase-js`: required for the selected database/auth provider.
- TypeScript and type-check tooling: safer schema/service boundary and typed feature work.
- React Router: URL-backed feature screens and refreshable deep links.
- React Hook Form + Zod: consistent form state and shared input validation; validate again in Edge Functions/database.
- Vitest: unit/component tests for normalization, validation, status and metric rules.
- Supabase CLI and pgTAP: repeatable migration/type generation and direct policy tests.
- Playwright: later browser end-to-end coverage; defer if setup jeopardizes workshop scope.
- TanStack Query: defer until observed data-fetch/cache invalidation complexity justifies it.

Avoid adding chart, icon, styling, or animation libraries unless an implemented requirement clearly needs one.

## Schema and security design

All addendum schema decisions must be designed and reviewed in Phase 3 before applying the first migration. Later feature phases should not discover unplanned schema needs. The initial migration design must account for:

- Core `profiles`, `leads`, `follow_ups`, `activities`.
- Lead stage constraints, normalized contact values, `lost_reason`, `enrolled_at`, `archived_at`, consent/campaign/UTM and selected student/guardian/contact/priority/tag fields.
- `lead_status_history`, `lead_assignment_history`, courses/sources lookup tables, lead notes, typed interactions and outcomes, follow-up outcomes/rescheduling, audit records, tags/link table, `is_active`, `updated_at` triggers, useful foreign keys and indexes.
- Search/pagination indexing; attachments metadata and Storage bucket/policies only if that requirement remains approved.
- Duplicate check/link behavior, function grants, fixed safe `search_path`, and minimal returned data. Counsellors receive existence-only ("a possible duplicate exists, ask your manager"); owner identity is manager-only.
- This is a single-branch design. Do not add `organization_id` or `branch_id`.

Tables/columns for later features may be provisioned in the initial reviewed migration, but their UI and workflows remain disabled until their feature phase. Every provisioned object needs a documented reason. The schema must use UUIDs, `timestamptz`, explicit constraints/FKs/delete behavior, and useful indexes.

RLS is mandatory on every client-exposed table and storage object. Review SELECT, INSERT, UPDATE (`USING` and `WITH CHECK`), and DELETE independently. Counsellor lead/follow-up/activity access is bounded by ownership or assignment; manager/admin team access is explicit. Profile roles cannot be changed through self-service. Never allow anonymous direct table writes for public intake. Server-side Admin API operations require Edge Function authorization, input validation, audit, and secrets in server environment only.

## Phase change log

| Existing plan | Amended direction |
|---|---|
| Phase 0 inspection | Retained; repeat read-only preflight and preserve dirty files. |
| Phase 1 visual shell | Retained; formalize current design spec and close out by review/commit, Vercel preview, and preview retest. |
| Phase 2 Supabase client/config | Split: TypeScript, routes, SPA rewrite and test foundation now precede database integration; client configuration/Auth follows schema. |
| Phase 3 schema/RLS | Expanded to include every accepted schema addition from the addendum before initial migration. |
| Phase 4 Auth | Retained; add `is_active`, Auth setting documentation, and controlled account lifecycle. |
| Phase 5 leads | Expanded to full admissions stages, Kanban, duplicate warning/linking, status/lost/enrollment history. |
| Phase 6 follow-ups/activity | Expanded with separate notes and typed interaction records; advanced follow-up features triaged separately. |
| Phase 7 dashboard/reports | Retained for truthful core metrics; advanced reports deferred. |
| Phases 8–9 quality/docs | Accessibility and tests become per-feature gates; CI, security hardening, privacy and operational docs move to final release phase. |
| Phase 10 deployment | Vercel preview is required after each feature; production is a separate, owner-authorized release gate. |
| New feature phases | Public intake/CSV and assignment/admin get distinct phases because of security, testing, and scope. |

## Per-feature plan and acceptance gates

Estimates: S = up to about half a day; M = about 1–2 days; L = more than 2 days, excluding provider/account delays.

| Phase | Goal and likely files | DB changes | RLS/security impact | Acceptance criteria | Test list |
|---|---|---|---|---|---|
| **0 — Preflight (complete)** | Inspect repo, scripts, Git state, and account prerequisites. | None. | Never read secret values; env check names only. | Baseline and dirty work identified; no changes overwritten. | `git status --short`, `git log -5 --oneline`, inventory source/config; record all account checks honestly. |
| **1 — Design spec and shell closeout (S)** | Document current design; preserve `src/App.jsx`, CSS and `index.html`; only fix verified defects. | None. | None; do not imply authentication. | Shell remains distinctive, accessible, responsive; review Phase 1 diff; commit intended files; authorized preview is deployed and retested. | Lint/build/diff check; all destinations; desktop/mobile, keyboard, reduced motion; preview URL smoke and refresh. |
| **2 — TypeScript, routing and testing foundation (M)** | Add TS incrementally, route views, shared feature/service/type structure, SPA rewrite. Files: package/lock, tsconfig, `src/main.tsx`, `src/App.tsx`, pages/features/types, `vercel.json`, test config. | None. | Route guards are UX only, not authz. | Current shell preserved; direct routes and refresh work locally and at Vercel preview; type-check is available. | Typecheck/lint/build; all routes; direct URL/refresh; mobile and reduced-motion regression. |
| **3 — Initial schema and RLS (L)** | Build/review repeatable migrations and generated DB types. Files: `supabase/migrations/`, optional CLI config, database types, SQL tests, schema docs. | All enumerated schema additions above; no later surprise tables/columns without approved migration. | RLS on every exposed table/storage bucket; role matrix; safe triggers/RPC grants; duplicate lookup not an enumeration endpoint. | Migration applies repeatably to dev; schema/types/policies agree; owner applies after review; policy behavior verified with ≥2 roles. | pgTAP/direct SQL SELECT/INSERT/UPDATE/DELETE; owner/role boundaries; RPC grants, fixed search path, forbidden calls; constraints/triggers/indexes; migration replay. |
| **4 — Supabase config and Auth (M)** | Client, config errors, sign-in/out/session/profile behavior, documented Auth settings. Files: `.env.example`, Supabase client, auth feature/hooks, README/tests. | Uses Phase 3 profiles and `is_active`. | Restrict profile access; no user role mutation; inactive access denied. | Missing vars fail clearly; valid/invalid auth, refresh/expiry, missing/inactive profile and counsellor default verified. | No-config, sign-in/out, session refresh, missing profile, forged role update, inactive account; local and preview. |
| **5 — Leads, pipeline and duplicates (L)** | CRUD/list/filter/pagination, Kanban, status history, Lost/enrollment rules, duplicate warnings and manager link. Files: `src/features/leads/`, services, validation, Kanban and tests. | Uses leads, stages, normalized contact, history, lost/enrolled fields, lookups, duplicate/link structures. | Counsellors see owned/assigned leads; team access manager/admin; function minimal output and grants; linking manager-only and preserves audit/children. | Create→refresh→search/filter→edit persists; statuses/history correct; Lost requires reason; Enrolled timestamp correct; duplicates detected; manager link safe. | E.164/email normalization, duplicate positive/negative/cross-owner, no enumeration, RPC authorization, pipeline invariants, link history, 10k pagination performance, preview retest. |
| **6 — Public intake and CSV (L; Later recommendation)** | Public form via Edge Function, CAPTCHA/honeypot/rate limit, CSV preview/import/export. Files: `supabase/functions/`, intake/import feature, validators/tests/docs. | Uses Phase 3 UTM/campaign/source fields and rate-control design. | No anonymous direct inserts; function validates and rate-limits; exports respect RLS; no service key in client. | Valid request creates lead; invalid/spam denied; import previews errors; export only returns authorized fields. | Abuse/rate limit, CAPTCHA/honeypot, malformed file/encoding, duplicate rows, partial failure, formula injection, unauthorized export, live preview. |
| **7 — Assignment and user administration (L; core assignment MVP)** | Manager assign/bulk reassign, safe deactivation/reassignment procedure; admin invite/role/deactivate only via protected Edge Function. Files: team/assignment UI, admin Edge Function, services/tests/docs. | Uses `lead_assignment_history`, `profiles.is_active`, audit records from Phase 3. | Manager-only assignment; admin operations server-side; role escalation denied; inactive users blocked; privileged actions audited. | Assignment traceable; bulk errors explicit; deactivation cannot orphan unaddressed leads; admin-only operations enforced. | RLS/role matrix, forged requests, bulk atomicity/partial failure, active sessions, deactivated users, reassignment, invite, role change, audit. |
| **8 — Follow-ups, notes and interactions (M)** | Create/update/complete/cancel follow-ups, lead timeline, notes and typed interactions. Files: follow-up/activity features, lead detail, services/tests. | Uses follow-ups, notes, interactions, outcomes/reschedule columns/tables from Phase 3. | Child rows inherit lead access; no direct table policy bypass. | Pending due-time rule correct; completed/cancelled excluded from overdue; history persists and is navigable. | Timezones/boundary; status changes; notes/interactions; direct child-table RLS; persistence; preview retest. |
| **9 — Dashboard and basic reports (M)** | Role-scoped real KPI cards and basic status/source summaries. Files: dashboard/reports, shared metrics/tests. | No new schema expected. | Aggregates return only RLS-visible records. | Metrics reconcile, use approved Enrolled/Converted definition, handle empty data and zero denominator; no hardcoded success. | Role fixtures, accessible totals, denominator, overdue, source/stage totals, empty/error, unauthorized aggregate, performance target. |
| **10 — Quality, operations and production release (L)** | CI, Dependabot decision, security headers/CSP, privacy/backup notes, final docs and production release. Files: `.github/workflows/`, dependency config, Vercel config, README/docs/tests. | Verify migration, audit, retention/erasure and backup strategy; avoid surprise schema changes. | Final RLS/security review, admin MFA, CSP origins, PII controls, rate limits; legal compliance requires qualified review. | CI passes; dev/prod projects and Vercel envs separate; restore/privacy guidance exists; performance measured; authorized live URL tested and reported only if observed. | Vitest, Playwright, pgTAP, type/lint/build, RLS matrix, CSP/security headers, 10k under-2s measurement, restore/runbook, final live auth/lead/follow-up/mobile regression. |

## Delivery loop for each feature

For each approved feature, proceed in this order: **develop → test locally → verify acceptance → review and commit scoped files → deploy Vercel preview → retest the deployed feature → proceed to next feature**. Record PASS/FAIL/NOT RUN and observed evidence. Fix failures before advancing.

The loop is gated by authorization for GitHub/Vercel/Supabase actions. Do not silently skip a commit or deployment; if blocked, report NOT RUN and get an explicit exception before advancing. Preview must use the development Supabase project. Production Supabase and Vercel settings are separate and only used at Phase 10 after owner authorization. Never include `.env`, secrets, the untracked master document, or unrelated work in a feature commit.

## Triage summary

The recommended two-day workshop MVP is: Auth, core lead pipeline/Kanban, duplicate warning and manager link, basic assignment, follow-ups/activity, role-scoped dashboard, RLS, and one verified deployment. Defer public intake/CAPTCHA, CSV, full admin console, round-robin, rich lead data, advanced interaction/follow-up/reporting, attachments, and integrations. Full line-by-line triage with effort and rationale is in [docs/spec-addendum.md](./docs/spec-addendum.md).

## Decisions resolved before Phase 3 migration

1. **Branch scope:** single branch; omit `organization_id` and `branch_id`.
2. **Terminal stage and conversion metric:** use `Enrolled` instead of `Converted`; conversion rate is Enrolled divided by accessible leads.
3. **Phone normalization:** default to India (+91), with an option to enter another country code; normalize to E.164.
4. **Duplicate disclosure:** counsellors receive only an existence response ("a possible duplicate exists, ask your manager"); only managers may see owner identity.
5. **Public intake:** defer public intake and CAPTCHA.

## Planned commands and setup

Existing local commands:

```powershell
git status --short
git diff --check
npm run lint
npm run build
npm run dev
```

After their dependencies/scripts are approved, expected checks may include `npm run typecheck`, `npm run test`, `npx supabase gen types typescript --local`, `npx supabase db push`, and `npx playwright test`. Final script names depend on selected tooling. Apply reviewed migrations through SQL Editor or an explicitly authorized Supabase CLI flow. Never inspect `.env` contents; test only variable-name presence. GitHub push, provider login, Supabase migration, Vercel preview, and production deployment require owner authorization.

## Risks and safeguards

- A SECURITY DEFINER duplicate lookup can disclose cross-owner match existence or become an enumeration oracle. Fixed `search_path`, minimum grants, auth checks, role-specific minimal responses (existence-only for counsellors; owner identity for managers), rate/abuse controls, and direct RPC tests are release gates. Probing a known list of phone numbers/emails remains an accepted residual risk despite rate limits and metadata-only check logging.
- Packing every addendum structure into Phase 3 increases initial migration and review complexity; document purpose of each object and keep later feature behavior disabled.
- Stage semantics alter KPI definitions; resolve Enrolled vs Converted before migration.
- Student/guardian details, consent, notes, attachments, retention and deletion expand privacy risk. Minimize PII, use fictional workshop data, and seek qualified DPDP Act 2023/legal review before real-data production.
- Bulk/admin work may partially fail or orphan records; design transactionality, error reporting, audit and deactivation procedure.
- Public intake/CSV expands attack surface; validate server-side, rate-limit, prevent formula injection, and never permit anonymous direct writes.
- Separate dev/prod Supabase projects and Vercel environment scopes. Document free-tier pause behavior, region/cost, backups/restore, CSP, monitoring and incident ownership.
- Phase 1 work remains uncommitted with other untracked files. Review and stage only intended paths; live preview/deployment remains NOT RUN until observed.

## Future roadmap — documentation only

Enrolled lead → `students` table retaining `lead_id` FK → batches/courses → fees/invoices → attendance → WhatsApp/email integration. Do not implement this roadmap now. Do not add `organization_id`/`branch_id` until multi-branch need is confirmed.
