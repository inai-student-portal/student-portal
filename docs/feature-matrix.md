# Student Portal — feature inventory (SP-001)

**Status:** preliminary static inventory, **not scope approval or acceptance**  
**Baseline:** `develop` (originated from `amirs`); GitHub snapshot 2026-11-10  
**Source of requirements:** `Student_Portal_Production_TZ_v1.0` (Draft, 10 November 2026)  
**Work item:** [SP-001](https://github.com/inai-student-portal/student-portal/issues/7)

The mere existence of a file or a functioning development homepage is **not** evidence that a feature is production-ready. Every row needs a designated owner, positive/negative test cases, an integration check and a customer decision. Statuses below reflect what can be established from repository inspection and initial boot/build observations, not end-to-end UAT.

| ID | Requirement | Current implementation evidence | Current assessment | Acceptance evidence still needed | Owner |
|---|---|---|---|---|---|
| FR-01 | Public pages and navigation | `frontend/src/app/page.tsx`, `about/`, `applicants/`, `students/`, `alumni/`, `contacts/` | Partial; multiple pages are static content | Approved sitemap, working direct URLs, actual content and mobile E2E | Unassigned |
| FR-02 | News CRUD and public publication | `backend/src/routers/news.py`, `frontend/src/app/news/`, `frontend/src/app/admin/news/` | Partial/untested | Draft must remain private, publication and archive transitions, image upload and tests | Unassigned |
| FR-03 | Events | `backend/src/routers/events.py`, `frontend/src/app/events/`, `frontend/src/app/admin/events/` | Partial/untested | Create/edit/publish/delete test, ordering and timezone acceptance | Unassigned |
| FR-04 | Information entities | `backend/src/routers/{teachers,programs,documents,partners,pages,settings}.py`, corresponding admin pages | Partial; permission gaps in baseline | Each resource CRUD + protected/private data and public-published filters | Unassigned |
| FR-05 | Unified authentication | `backend/src/routers/auth.py`, `frontend/src/app/login/page.tsx` | Incomplete; client-readable token and non-revoking logout in baseline | Single login with secure session, password recovery/change, logout revocation, negative tests | Unassigned |
| FR-06 | Student cabinet | `frontend/src/app/students/profile/page.tsx`, `backend/src/routers/profile.py` | Partial; auth cookie accessed in client | Own-profile access, profile updates, EBILIM links, rights and E2E tests | Unassigned |
| FR-07 | Club applications (conditional scope) | `frontend/src/components/profile/ClubApplicationForm.tsx`, `backend/src/routers/clubs.py` and club membership model | Incomplete: UI calls `joinClub` local store; confirmation required | Written scope decision, persistent requests/statuses, repeat-application and permission tests | Unassigned |
| FR-08 | Student resumes (conditional scope) | `frontend/src/components/profile/ResumeForm.tsx`, `frontend/src/app/alumni/resumes/page.tsx` | Incomplete: UI displays submission success without server persistence | Written scope/privacy policy; persisted draft/submission/moderation/consent and negative E2E | Unassigned |
| FR-09 | Admin UI | `frontend/src/app/admin/`, `backend/src/routers/admin.py`, `dashboard.py` | Partial; some mock dashboard metrics | Real stats, granular permissions and complete admin scenarios | Unassigned |
| FR-10 | Files | `backend/src/routers/upload.py`, `src/schemas/upload.py`, `/uploads` mount | Incomplete; startup + response contract under repair | Content validation, private files, persistent storage, restore, HTTP checks | Unassigned |
| FR-11 | Search | `frontend/src/app/search/page.tsx` | Present, behavior unverified | Public-only results or explicit deferral of global search | Unassigned |
| FR-12 | External integrations | EBILIM links in frontend navigation | Partial/untested | Approved URL and no credential leakage / unauthorized SSO assumptions | Unassigned |
| FR-13 | Errors and UI states | Scattered page-level try/catch, loading flags | Inconsistent | Actual server-confirmed success; 401/403/404/409/422 UX tests | Unassigned |
| FR-14 | Admin audit | No dedicated audit model in `backend/src/models/` | Missing in reviewed tree | Persisted actor/action/time, immutability by editors, queries and tests | Unassigned |
| FR-15 | Content and migration | Public pages/data folders exist; source-of-truth inventory absent | Incomplete | Content manifest, verified imports, redirect plan, owner sign-off | Unassigned |

## Current architecture evidence

- UI: Next.js 14.1.0 + React 18 + Mantine, served by a dev-oriented Dockerfile.
- API: FastAPI, SQLAlchemy and SQLite default.
- DB models currently include: `User`, `Club`, `ClubMembership`, `News`, `Event`, `Page`, `Teacher`, `Program`, `Document`, `Partner`, `Setting`. **No `Resume` or `AuditEvent` model** is present in the inspected tree.
- Initial GitHub CI was added under SP-003/SP-004; a clean Next.js production build and backend smoke checks passed, but this is not feature acceptance.
- Security and startup remediations are tracked separately in PRs #6, #14, #16 and #17; they are **not** considered delivered until merged, tested and verified.

## Pending customer decisions (do not guess)

1. Is student self-registration required, or will staff provision users / use an institution-issued identity?
2. Are club applications and resumes in the first release? Specify workflows, moderators, retention and personal-data consent.
3. How may authorized employers receive approved resumes **without employer accounts**?
4. Which languages and pages are mandatory for release, including redirects and source-of-truth content?
5. What domain, hosting, storage, backups, retention policy and deployment budget have been approved?
6. Who will own the release, maintain the server and respond to incidents?

## Next steps

- Review every FR row with the owner and curator; add GitHub issues and test identifiers.
- Fill the `Owner` column and `Acceptance evidence` (PR, tests, UAT links).
- Convert every **approved** requirement to an explicit acceptance checklist; defer unapproved optional features.
- Request written approval for the agreed release scope; only then mark SP-001 done.
