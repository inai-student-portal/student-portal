# INAI Student Portal — full-product QA and design acceptance

**Status:** Working test plan, **not** signed off.  
**Target:** Draft UI branch `fix/public-ux-responsive-i18n-20261112`; PR #82.  
**Environments:** local production-mode preview on localhost:3000 (human performance/design), disposable E2E stack (automated functional checks).  
**Important:** Test fixtures, screenshots and the QA runner must never access the local user's `student_portal.db` or institutional data.

## Run the entire browser suite without modifying the preview

From the project root on a Mac with OrbStack/Docker:

```sh
git fetch origin
git switch fix/public-ux-responsive-i18n-20261112
git pull --ff-only
sh scripts/run-local-e2e.sh
```

The script first executes the **Python backend pytest suite** in a disposable container, then starts a separate Docker Compose test project with an isolated network, Chromium browser runner, test backend, test frontend and **new, temporary SQLite databases and upload storage**. There are no host-published ports and the user's preview at `localhost:3000` stays untouched. The command reports both backend and browser exit statuses, exits nonzero if either fails, and shuts down its test containers automatically. Screenshots and the HTML report are stored under `.e2e-results/` (ignored by Git). The test runner image and dependencies must be downloaded from free public registries; initial setup needs internet. This command has **not yet been run on the user's Mac by the assistant**, so any launch-specific problems must be validated from real output.

Backend tests run through `backend/Dockerfile.test`, installing `backend/requirements-dev.txt`. The isolated test project uses a temporary in-container file system, not the user's live development DB. To view the report, open `.e2e-results/html/index.html` once the suite has completed. GitHub Actions cannot supply an independent green status while issue #80 blocks compute.

## Evidence rules

Use four states per check: `PASS` only after actually observing its result; `FAIL` with screenshot, route, browser, expected/actual and relevant log; `BLOCKED` with reason; `NOT RUN`. **No percentages based only on source code or compile success.**

A successfully running Docker container does not prove that backend APIs are ready, user flows work or the interface is production quality. Security, accessibility and mobile layout need both automated checks and human review.

## Administration acceptance matrix

| Area | Required user interactions | Existing automated coverage (not executed here) |
|---|---|---|
| Login and access | Correct login, invalid email/password, forced password rotation, logout, revoked cookie, staff MFA and recovery | sp005-guard, sp005-staff-mfa, sp010-account-recovery, sp010-login-validation-errors, sp010-required-password-rotation |
| Dashboard | Verified role, actual counts and recent activity, outage and retry | sp001-dashboard-failure, sp001-admin-shell |
| Users | Server-wide search, role filter, pagination, create student, edit, deactivate, temporary password reset, prevent admin privilege escalation | sp001-admin-user-management, sp001-admin-directory-search, backend tests |
| Teachers / organigram | Create, edit, validate photo, archive/public visibility, no broken links | sp001-admin-directory-search, backend CMS tests |
| Programs | Create/edit, publication, hero image, link to real published content, no invented syllabi | sp001-admin-cms-pagination, sp014-programs-publication, sp014-home-program-publication |
| Documents | Create/update, public visibility, private document access, download and permissions | sp001-documents-download, backend media tests |
| Partners | Create/edit, image/link validation, publication and directory search | sp001-admin-directory-search, backend CMS tests |
| Pages | Blocks, Unicode slugs, menu location/order, publish/archive, real public result | cms-publication, backend CMS lifecycle tests |
| News | Draft/edit/publish/archive, search, pagination and public date | cms-publication, sp001-admin-cms-pagination |
| Events | Date/category, create/edit/publish/archive, public result and pagination | cms-publication, sp001-frontend-regressions |
| Clubs | Create/edit/archive, public details, app approval/rejection | sp009-admin-club-cms, sp009-multi-club-actions, student-portal |
| Resumes | Moderator views pending queue, approves/rejects, student sees status, revoked consent | student-portal, sp001-moderation-outages, backend resume tests |
| Settings | Edit contact, site title, social HTTPS links, create/delete custom settings, public reflection | sp001-public-contact-settings, backend public-settings tests |
| Uploads | Accepted images/PDF, invalid MIME/content, file-size limit, referenced-image deletion refusal, staff role denial | backend tests/test_sp012_media_security.py and test_sp012_media_backup.py |

## Student acceptance matrix

| Area | Required interactions | Existing automated coverage (not executed here) |
|---|---|---|
| Authentication | Student login, cannot access admin URLs/APIs, logout truly revokes session | student-portal, sp005-guard |
| Profile | Current full name/short name, edit and reload, course/group/direction read-only, validation | sp001-profile-edit, backend auth tests |
| Clubs | Available directory, club detail, one/multiple applications, pending state, cancel, admin approval, leave, persistence | student-portal, sp009-club-*, sp009-multi-club-actions |
| Resume | Create, edit, save, required fields, consent, submit, moderation, rejection, withdraw; never expose private profile accidentally | student-portal, backend resume tests; **final product policy still pending INAI** |
| Documents & academic info | Correct links, download access, honest absence of information, no fake student records or unsupported features | sp001-documents-download, sp001-honest-profile-alumni, sp001-ui-placeholders |
| Mobile profile | Edit forms, tabs, action buttons, error text and logout visible within phone viewport | sp015-all-role-routes-visual (new), targeted manual review |
| Password / MFA | Student password change, expired session, staff-only MFA rejection | sp010-required-password-rotation, sp005-staff-mfa, backend tests |

## Public-site design acceptance

- **320, 375, 390, 768, 1024, 1280 and 1440 px**, portrait/landscape where applicable. No horizontal scrolling, overlapping images/headings, clipped cards, offscreen forms, tiny hit targets or inaccessible navigation.
- Verify all six homepage sections: hero, about, reasons, programs, news, events. Unpublished CMS material must not be displayed as public truth.
- Verify all link/button actions with **one click/tap**. Check browser console, network failures and page transitions; compare a compiled production preview against Next development mode before making performance claims.
- Test Russian, English, Kyrgyz, German switching, persistence and page `lang`. **The current branch translates only the public shell and homepage, not every page or CMS content. This is a known release blocker.**
- Review hierarchy/typography, whitespace, color contrast, focus states, keyboard tab order, popups, errors/empty/success states and screenreader names.
- Review admin and student UX at all widths; after automated screenshots, visually inspect `.e2e-results/html/index.html`.
- Existing branding is a **provisional INAI wordmark**. Official INAI logo and design approval are required before institutional presentation.

## Automation newly added in this branch

- `sp015-all-role-routes-visual.spec.ts`: all primary admin/student routes, document overflow guard, body error text and screenshot collection at 320, 390, 768, 1440.
- `sp015-public-design-languages.spec.ts`: all four languages, persistence after reload, homepage block count, viewport clipping and responsive navigation.
- Per-run Docker QA runner via `sh scripts/run-local-e2e.sh`: isolated services and data, no reuse of the live preview.
- Existing E2E and backend tests remain in the repository; their *results* are unknown until executed.

## Conditions for INAI design demonstration

1. All critical/security failures fixed; no broken primary user interaction or missing homepage section.
2. The team reviews the actual screenshots on mobile/tablet/desktop and records accepted design changes.
3. Each administrator/student acceptance scenario has an evidence-backed result.
4. Demo uses fictional, clearly labeled student and CMS records; no real private data.
5. Team and INAI decide which complete translations are required for the demonstration vs eventual release.
6. Institutional owner approves the official logo and overall visual identity.

Production deployment, official content and resume privacy-policy choices follow institute design approval; they are not prerequisites for *first* safe demo but remain mandatory for launch.


## First real Mac run — November 12, 2026

The user executed `sh scripts/run-local-e2e.sh` on branch commit `5226fb3` and supplied the actual logs. **Not green.**

| Suite | Observed result | Notes |
|---|---|---|
| Backend pytest | **100 passed, 1 failed, 3 skipped** | One source-inspection check attempted to read `/docker-compose.yml` inside the test image; fixture was not mounted. |
| Browser Playwright | **74 passed, 12 failed** (86 total) | Core admin/student login, CMS publication, club moderation, resume/permissions passed. Failures clustered around mobile horizontal overflow, stale post-i18n text/selector assertions, nested `main` landmarks, and locale test using label that changes after switching. |
| HTML report | **not generated** | HTML reporter raised `ENOENT: mkdir '/work/playwright-report'`. |

**Specific measured mobile failures:** at viewport 320px, document width was 394px (+74); 375px was 394px (+19); 390px was 394px (+4). The same 394px floor affected public homepage, published program listings and student profile. Strong root-cause candidate: the public Header used Mantine `Group` with Tailwind `hidden lg:flex`, letting Mantine's display styles override mobile hiding of the 256px search box and language selector. The search wrapper is now native `div` with `hidden lg:flex`. **Must measure again; not yet confirmed fixed.**

**Fixes committed after the run:**
- Bind read-only root `docker-compose.yml` solely for the backend source-inspection test; no student data mounted.
- Store Playwright HTML report under persistent `test-results/html` and remove nested bind mount.
- Update outdated RU-only test to verify functional four-language selector, fix translated program-error text assertions, and use stable selector independent of locale-specific accessible label.
- Replace nested `main` in club, DAAD, schedule, exams, projects, and rating pages with `section`.
- Fix potential responsive header display conflict.
- Add diagnostic details of overflowing DOM nodes to visual tests if the mobile issue recurs.

**All changes require another actual full run**, comparing outputs rather than assuming they passed. A passing QA suite remains distinct from human visual acceptance and complete institutional content localization.


## Second real Mac run — November 12, 2026

The user reran `sh scripts/run-local-e2e.sh` at commit `e2fc90f` and supplied full logs:

| Suite | Actual result |
|---|---|
| Backend pytest | **101 passed, 3 skipped, 21 warnings**, exit 0 |
| Browser Playwright | **85 passed, 1 failed** of 86, exit 1 |
| Compile | `npm run build` in Docker succeeded |
| Mobile | All home viewport tests at 320, 375, 390, 768, 1024, 1440 passed; admin & student smoke/screenshots at 320, 390, 768, 1440 passed |
| HTML report | Test process displayed a *configuration clash warning* because `test-results/html` was nested under `test-results`; user was able to open HTML path, but we should ensure no artifacts are deleted. |

**Remaining failure (test locator, not proven application malfunction):** `sp015-public-design-languages.spec.ts` mobile flow called `page.getByLabel('Язык')`; it resolved to the header's *hidden desktop* `select`. The visible mobile selector is inside Mantine's open Drawer (`role="dialog"`). Updated test to scope by the open dialog and target its visible language combobox, preserving the actual UI interaction instead of force-selecting a hidden field.

**Reporter correction:** raw traces/screenshots now in `test-results/artifacts`, separate from HTML report `test-results/html`; both still persisted under the single `.e2e-results` host bind mount.

**Current state:** these two corrections have been committed after the second run; neither was retested yet. A browser suite with all green must still be followed by manual design review, visual screenshot inspection, accessibility, complete localization of internal content, and action-level admin/student UAT. Browser route smoke passing does not prove every possible CRUD path.

## Third real Mac run — verified green, November 12, 2026

Revision: `2ceb896`. The user ran `sh scripts/run-local-e2e.sh` on the Mac and shared the complete log:

| Check | Result |
|---|---|
| Backend pytest | **101 passed, 3 skipped, 21 warnings**, exit 0 |
| Chromium / Playwright E2E | **86 passed**, exit 0 |
| Next.js production-mode build | Successful in Docker |
| QA wrapper | `Both suites reported success.` |

Tests covered a set of admin, student, public, CMS publishing, security, responsive and language-switching scenarios. This **does not** satisfy the entire functional/design acceptance matrix automatically. Remaining uncompleted items include comprehensive action-level tests across every admin form and student workflow, browser/device visual acceptance, site-wide multilingual CMS content and approved INAI branding. PR #82 remains draft. Issue #83 remains open.


## Fourth real Mac run — 12 November 2026, new CRUD suite

The user provided output of `sh scripts/run-local-e2e.sh` at revision `7f63971`:

- Backend: **102 passed, 3 skipped, 21 warnings, exit 0**.
- Playwright: **89 passed, 2 failed of 91, exit 1**.
- All older browser checks and new document, partner and setting CRUD flows passed.
- `sp016-admin-programs-crud.spec.ts`: first form submit emitted no observed `POST /api/admin/programs` within 12 seconds. This is not proven to be an API failure; the cause may be browser validation or a blocking alert. The test now actively selects a category, inspects HTML-invalid controls, automatically captures alert text and reports diagnostics if the request is still missing.
- `sp016-admin-teachers-crud.spec.ts`: `getByLabel("ФИО", { exact: true })` timed out. Source shows a required Mantine input with the placeholder `Иванов Иван Иванович`. Replaced brittle exact label lookup with placeholder lookup and added a visible heading check. Behavior must be reverified.

**Important:** the fourth run did **not** pass. The two targeted test changes above have not been rerun. Do not mark this feature area accepted or the draft PR ready to merge.


## Fifth Mac attempt — browser suite BLOCKED by remote registry

The user ran `sh scripts/run-local-e2e.sh` at `6fe916f`:

- **Backend:** 102 passed, 3 skipped, 21 warnings, exit 0.
- **Frontend:** **not executed**. Docker build could not fetch source-image metadata from `mcr.microsoft.com/playwright:v1.65.0-noble`: a manifest HEAD request ended with `EOF`.
- This is a transient/remote registry connectivity or Docker image resolution problem, **not** evidence that the new program/teacher CRUD tests pass or fail. The last browser result remains 89/91 on the prior run.

Infrastructure mitigation added afterward:
- Docker Compose mounts current browser test specs, frontend source and Playwright configuration read-only into the disposable runner, so test changes do not require a newly built Playwright runner image.
- The shell runner reuses the existing locally built `student-portal-e2e-runner:latest` image **only when its embedded `package-lock.json` exactly matches the current working tree**, then builds the backend and production frontend as usual and starts the isolated stack without triggering a runner rebuild.
- If no dependency-compatible image exists, the runner build retries up to three times and reports an infrastructure blocker if the registry remains unreachable. Real browser failures are not retried or disguised.
- The app preview at localhost:3000 and its database remain untouched; QA remains entirely disposable.

**Status:** mitigation committed, unverified on the user's Mac. Re-run the QA command and evaluate actual browser output before accepting the new CRUD changes.


## Sixth real Mac run — November 12, 2026: cached runner works, 90/91 browser

User ran the full QA command at `c8f7630`:

- **Backend:** 102 passed, 3 skipped, 21 warnings; exit 0.
- **Browser:** **90 passed, 1 failed of 91**; exit 1.
- **Offline-capable runner mitigation verified:** `Using cached Playwright runner with matching package-lock.json.` Chromium started and ran all 91 tests without a fresh Microsoft Container Registry manifest request.
- **Teacher CRUD now passes**, including creation, editing, archiving and restoring. Document/partner/settings CRUD tests also pass.
- **Only failure:** `sp016-admin-programs-crud.spec.ts` found a browser-native invalid required textarea, placeholder `Краткое описание программы`: `Please fill out this field.`
- **Root cause in test:** the create and edit forms each contain two `label="Описание"` textareas: required program description and optional feature description. Playwright's `getByLabel("Описание", { exact: true }).first()` matched the optional one because the required one has an extra required marker in the accessible label. The real required field remained blank, and the browser correctly prevented POST. The test now targets `getByPlaceholder("Краткое описание программы")` in both flows and asserts its value before submission.
- **The latest locator change has not been run yet**. Expected 91/91 is a target, not a verified result.

This does not complete all full-product UAT or visual/institutional acceptance.


## Seventh real Mac QA run — verified all green (November 12, 2026)

The user ran `sh scripts/run-local-e2e.sh` at `7e69d6f` and supplied the full terminal log:

| Suite | Verified outcome |
|---|---|
| Python pytest | **102 passed, 3 skipped, 21 warnings**, exit **0** |
| Chromium / Playwright | **91 passed / 91 run**, exit **0** |
| Isolated Docker QA wrapper | `Backend pytest exit: 0`, `Browser E2E exit: 0`, `Both suites reported success.` |
| Cached Playwright image | Used matching `package-lock.json` to avoid remote registry lookup successfully |

This run verifies the completed SP016 administrative CRUD test pack: programs create/edit/publish/archive/restore; partners; teachers archive/restore; documents upload/publish/archive/restore; private/public settings. It also covers the earlier admin, student, authentication, moderation, responsive and public CMS tests as defined in the suite.

**Remaining acceptance work:** account deactivate/reactivation policies, session and password reset edge cases, moderation rejection/retries, additional negative and concurrency cases, translation completeness, manual visual review, official INAI content and operational launch criteria. All-green automation is a milestone, **not** production sign-off. The change branch remains in draft PR #82.


## SP017 follow-up — account reactivation

Code review identified a functional gap: an admin could deactivate a student account from `/admin/users`, and the backend could reactivate it via `PUT /api/admin/users/{id}`, but the user list did **not expose a reactivation control**. Inactive accounts were effectively stranded in the operator UI.

New changes in PR #82:
- Inactive user rows now have an explicit **Восстановить** action. It uses existing authorized `PUT` API (no new unauthenticated capability). Reactivation retains account details and explicitly warns that previously revoked sessions stay invalid; accounts disabled for compromise should have their password reset.
- Deactivation confirmation now explains session invalidation; errors returned by the server are shown.
- New backend regression `test_admin_reactivation_does_not_revive_old_session_tokens` checks that a token used before suspension is **still invalid after restoration**, the account's `auth_version` advances, user/student cannot grant themselves admin permissions, and the account change is audited.
- New Playwright `sp017-admin-user-reactivation.spec.ts` creates a disposable student in the isolated QA stack, suspends and restores via the user list, and checks the persisted group and statuses.

**Verification:** the new backend regression and browser reactivation scenario both passed in the isolated Linux run below.


## 13 November 2026 — isolated integration QA

- On PR head `0099804`, the Linux run passed **103 backend tests** against disposable SQLite. Three PostgreSQL-only tests were skipped there and then **all three passed separately** on disposable PostgreSQL 17.11. Alembic reached `0008_force_password_rotation`, a second upgrade succeeded and `alembic check` detected no schema drift.
- Next.js standalone production build and TypeScript passed. The first Chromium run passed 91 of 92 tests. The public search test found two links to `/contacts`: the site navigation and the correct search result. The result was rendered and the private-content assertions passed.
- After scoping the assertion to the search result card, the **full Chromium suite passed 92/92** (2.9 minutes), including admin deactivation and restoration, student/club/resume flows and the public search regression.
- The integration candidate preserves the four manual-only GitHub Actions workflows from `develop` at `8a2e86b`. No workflow was started to obtain these results.
- Environment: Python 3.12 and Node 24 on Linux, Playwright 1.65 with its Chromium headless shell, standalone Next.js and FastAPI behind a loopback same-origin proxy. Large decorative assets absent from the test snapshot were not assessed. This was not a Docker/Caddy production smoke, backup/restore exercise, human visual audit or staging sign-off. The PR remains draft for independent functional acceptance and release checks.


## Independent functional handoff — 13 November 2026

- Added two live browser scenarios without mocked API responses: operator password recovery with session revocation and mandatory rotation, and student resume rejection, correction, resubmission, approval, and withdrawal of consent. Each creates its own disposable student.
- Both targeted scenarios passed. The complete isolated Linux Chromium run passed **94/94** in 3.6 minutes. TypeScript `tsc --noEmit` also passed. No application source, backend, or workflow files changed in this follow-up.
- [Manual functional acceptance checklist](manual-functional-acceptance.md) includes 10 scenarios and a separate localhost-only Compose overlay. The YAML and shell instructions were checked, but the Docker launch itself was not run in the Linux QA workspace. Independent teammate results are still pending. This is not staging or visual sign-off.
