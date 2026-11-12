# Student Portal — frontend business-logic audit (12 Nov 2026)

Baseline: `develop`. Fixes: PR #79. This audit separates implemented product behavior from policies that still require INAI approval. It is **not** a deployment approval.

## 1. Actor and workflow invariants

| Actor | Expected behavior | Implementation boundary |
|---|---|---|
| Guest | Browse published CMS content, public documents, programs, clubs and contact details | Never receives private resume or arbitrary admin settings |
| Student | Log in, change allowed personal fields, apply to clubs, manage own resume | Own academic course/group/direction are read-only; clubs and resume actions require valid session |
| News editor | Maintain allowed news records | Server permission checks determine scope, not hidden buttons |
| Events editor | Maintain allowed event records | Server permission checks determine scope |
| Resume moderator | Review pending private resumes | No public resume directory is implied |
| Admin | Standard content and user workflows | Must not grant privileged roles or deactivate privileged users |
| Superadmin | Manage privileged account roles with server safeguards | Cannot silently change own role/deactivate own account |

There is **no employer login**. An admin route is never secured by merely hiding its menu link; API authorization must reject forbidden requests.

## 2. State transitions and UX contract

| Workflow | Present server states | Frontend responsibility |
|---|---|---|
| News and events | `draft -> published -> archived` (editor operations subject to permissions) | Only public API records appear to guests; 404 means unavailable, 503 means retry |
| CMS pages | `is_published = false / true`, soft archive | Menu and content must use published, active records; Unicode slug resolves correctly |
| Programs | Draft/published + active state | No hardcoded fallback re-publishes a hidden program |
| Club application | `pending -> active` or `pending -> rejected`; pending can be cancelled; active can be left | Exact club ID on every action; clear pending vs member state; never presume 'none' after a failed lookup |
| Resume | `pending -> approved/rejected`, `withdrawn`; an edit returns to pending | Resume remains private; consent recorded separately; do not imply auto-publication |
| Site configuration | Public allowlisted keys versus privileged list/create/edit/delete | Public contacts and footer use public endpoint; errors do not produce false 'saved' confirmation |
| Admin users | Active/inactive, role changes and temporary-password reset | Server-wide search and stable pagination; forbid privileged changes unless authorized |

Current resume implementation **does not include a separate draft state**, despite draft planning notes. Do not implement a public resume catalog or a new retention/deletion lifecycle without product/privacy approval.

## 3. Fixes included in PR #79

- Implemented settings CRUD and explicit request states in admin.
- Added a reusable race-safe paginated list hook for seven admin modules and full-database search plus backend pagination where missing; existing unpaged callers remain supported.
- Added server-side user search and stable pagination (first-page-only search is not sufficient).
- Kept student profile usable if optional clubs/resume APIs fail.
- Made multiple simultaneous club memberships independently actionable with exact IDs.
- Made admin club and resume moderation lists fail closed during API outages; duplicate decisions are disabled.
- Blocked club-detail actions while the membership state is unknown.
- Connected contacts/footer/social links to allowlisted public settings with safe HTTPS handling.
- Preserved main published news/event details if optional related feed fails.
- Differentiated true CMS 404 from service 503; corrected encoded Unicode slug handling.
- Removed non-existent PDF download links.
- Marked unknown academic course facts as unpublished instead of providing fabricated credits/hours/teacher details.

## 4. Remaining work before calling the frontend complete

**P1 — product/engineering**

1. **Implemented in this PR:** public news/event archive now uses server-side search, category filters, full-table counts and stable pagination. Regression coverage includes 60+ published entries. Confirm on real data before release.
2. Resume policy: approve lifecycle (create draft? submission? edit while under review?), whether moderators can approve without publication consent, data retention, deletion/anonymization and access rules. Then implement both backend enforcement and frontend UX.
3. Approve the institutional content: verified syllabus data/documents, programs, admissions fees, official contacts and URLs; replace remaining static informational sections as per the accepted CMS scope.
4. Moderator error/empty states have been hardened in this PR. **Still required:** INAI sign-off on role and moderation UX, plus full end-to-end permission tests.
5. **Implemented in this PR:** all seven admin CMS list views — news, events, pages, programs, teachers, documents and partners — use server-side search and real load-more pagination; no status counter pretends the first batch is the complete database. Each error is retryable; later records are covered by tests.

**P2 — release quality**

- End-to-end role matrix, multiple concurrent memberships, Cyrillic slugs, 401/403/404/409/422/503, loading and retry, mobile layouts, keyboard accessibility and cross-browser tests.
- GitHub Actions currently fails before running any steps on the latest PR head. Repository owner diagnostic checklist and evidence: [issue #80](https://github.com/inai-student-portal/student-portal/issues/80). Restore runner execution and require all latest-head checks to pass; do not interpret these infrastructure failures as an application test result.
- Verify real media file URLs, document downloads and publish/archive propagation on deployed same-origin proxy (not just local fixture data).
- Confirm production monitoring, backups, rollback and institutional acceptance; these are not frontend-only.

## 5. Acceptance checks for this PR

- Admin can add the first setting and it is persisted; a guest can view only allowlisted public settings.
- User number 101+ is searchable; 50-record pagination is stable; inactive user action is disabled.
- Profile is readable when the resume API is 503; actions whose state is unknown are unavailable.
- For two distinct memberships, cancel/leave touches the selected club's ID, not the first item.
- Related feed failures do not hide a valid news/event; true 404 is not reported as temporary outage.
- Cyrillic CMS slugs resolve after publish and do not appear after unpublish.
- No missing syllabus PDF links or speculative course credits/hours are offered as confirmed.
- **Unverified on latest head:** frontend build, backend tests, PostgreSQL, container smoke and Playwright E2E. Actions issue #80 blocks execution. Maintainer elected to merge a development candidate without green CI, followed by teammate manual QA; this is NOT production acceptance.

## 6. Explicit non-goals

Employer auth, public CV browsing, chat, AI diagnosis, microservices migration, new mobile app and release deployment are out of scope for this change. Do not add those just to make the frontend appear more complete.


## 7. Follow-up on PR verification and security (12 Nov, current head)

- GitHub Actions PR checks are still blocked **before runner allocation** (runner ID 0 and no steps). An attempted rerun of CI run `43235394762` produced a second identical 0-step failure. See [issue #80](https://github.com/inai-student-portal/student-portal/issues/80). Repository is private, organization-owned. Billing or org Actions policy must be reviewed by an owner; exact check-run annotations were not accessible to the current integration. No CI result on the latest head is being claimed.
- All three PR workflows now use `concurrency` with `cancel-in-progress` to avoid spending private-repo Actions minutes on superseded commits; this does not override any account-level block.
- Security review found that an administrator could delete uploaded images still in use. `DELETE /api/admin/upload/file` now rejects referenced CMS media (direct fields, cross-category page blocks, and supported rich text), with test coverage. Archive/reference protection is independent of the deferred content upload task.
- Staff image-upload permission matrix has additional negative tests: news and event editors cannot upload into each other's categories, access privileged site settings, or delete arbitrary files.
- Admin shell now displays the verified user's actual role/name, removes non-working search, fake notification count, and inert account menu actions. Mobile navigation has an accessible open/close action and route-selection behavior, with browser test coverage. This is an implementation, **not** a verified mobile UAT pass.

### Merge gate

**Development merge exception (explicit maintainer decision):** PR #79 may be merged into `develop` with GitHub Actions blocked. Treat every CI result as **unknown**, not passing. An independent teammate must complete [manual QA](manual-qa-handoff.md) and fix every blocker/high-impact regression before any production deployment. The real production release workflow continues to require exact-commit CI checks, migrations, smoke tests and release approval. This is a decision to sequence testing after the development merge, not to remove the release safety gate.
