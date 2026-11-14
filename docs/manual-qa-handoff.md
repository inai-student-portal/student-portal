# Student Portal — manual QA handoff (develop)

**Audience:** team member independently testing the project after PR #79 is merged.  
**Status:** development candidate, not an INAI-approved production release.  
**Scope:** technical features only; verified institutional content and resume product/privacy decisions are deferred.

## 1. Get a reproducible development environment

Use a **separate disposable local environment**. Do not run seed scripts or destructive checks against any real university database.

```bash
git clone -b develop https://github.com/inai-student-portal/student-portal.git
cd student-portal
cp backend/.env.example backend/.env
python3 -c 'import secrets; print(secrets.token_urlsafe(48))'
```

Add the generated value as `SECRET_KEY` to the ignored `backend/.env`. For Docker Compose on macOS, use OrbStack/Docker. Run:

```bash
docker compose up --build -d
docker compose ps
docker compose logs --tail=100 backend frontend
```

Visit `http://localhost:3000`, `http://localhost:8000/health` and `http://localhost:8000/docs`. Development Compose deliberately publishes local ports; **never expose them publicly**. Use users created through the supported administrator workflow. Do not copy or share real user passwords or screenshots with tokens.

If the stack does not start, record the error **and the exact commit SHA**; do not call the feature a fail until its prerequisites are present.

## 2. Manual test matrix

Mark each item PASS, FAIL or BLOCKED. For FAIL record the exact page, role, steps, expected/actual result, screenshot/video (with personal data redacted), and browser.

| ID | Actor | Test steps | Expected |
|---|---|---|---|
| M01 | Guest | Open home, admissions, programs, news, events, contacts | Public site loads without a login |
| M02 | Guest | Navigate directly to `/admin/dashboard`, `/admin/users`, `/students/profile` | Redirect to login; no private content |
| M03 | Student | Login with provisioned account, load profile, edit permitted name | Own profile displayed and saved |
| M04 | Student | Attempt to modify academic group/course through UI or an API request | Server refuses unauthorized changes |
| M05 | Student | Apply to two different clubs, cancel one pending request | Only selected club's pending request changes |
| M06 | Student | Have two active club memberships, leave one | Other club membership remains active |
| M07 | Administrator | Create a news draft, then open its URL as guest | Draft is not publicly visible |
| M08 | Administrator | Publish a news item and reload guest news feed/detail; then archive | Published item appears; archived item disappears |
| M09 | Administrator | Repeat publication/archive on an event | Public visibility matches published active state |
| M10 | Administrator | Create/edit/publish/unpublish CMS page with Cyrillic slug and image block | Saved blocks persist; only published page is public; Unicode URL works |
| M11 | Administrator | Create 55+ news/events and search for a record beyond the first 50 | Search finds full-table record; Load More shows later records |
| M12 | Administrator | Repeat 55+ paging/search on pages, teachers, programs, documents and partners | No records silently omitted |
| M13 | Administrator | Create, edit, delete one site setting; view contacts as guest | Changes persist; public API exposes only allowlisted contact keys |
| M14 | News editor | Open its assigned news section, then attempt direct event/user/settings API URL | News operations permitted; cross-role operations denied 403 |
| M15 | Events editor | Access event section, then attempt news/user API URL | Event operations permitted; others denied 403 |
| M16 | Student/Guest | Request unpublished document via direct URL | Download unavailable (404), even with direct filename |
| M17 | Administrator | Upload valid image and attach to a CMS page, then attempt deleting uploaded file | Referenced file deletion rejected (409) |
| M18 | Administrator | Unlink image from all content and delete | Deletion succeeds and no published page breaks |
| M19 | All roles | Open website at 390px phone width, tablet and 1440px desktop | Readable content, functioning admin mobile navigation, no blocking overlap |
| M20 | All roles | Use keyboard Tab/Enter/Escape on menus, dialogs and forms | Focus works, actionable controls reachable, correct labels |
| M21 | Logged-in staff | Log out, use Back and attempt previous private direct URL | Session revoked, no privileged content |
| M22 | Staff | Test required password change after operator reset | Temporary password cannot access other protected endpoints |
| M23 | Staff | Turn on MFA, sign in with OTP, attempt stale OTP/recovery reuse | MFA required and one-time codes cannot be reused |
| M24 | Administrator | Reload site with backend stopped, then restore backend | Clear errors/retry; no false 'saved' message or unauthorized mutation |

**Excluded by product decision:** final resume lifecycle/privacy, published resume browsing, and accuracy of institutional text, admission amounts, program/syllabus PDFs, external URLs. File upload and document permissions themselves **are** included.

## 3. Issue report template

```text
Commit:
Area / test ID:
Role and browser:
Steps to reproduce:
Expected:
Actual:
Screenshots or video (redacted):
Severity (blocker/high/medium/low):
```

Fixes should be separate pull requests into `develop` and linked to the manual QA issue. A previous manual PASS does not validate newly modified code without retesting.

## 4. Release decision

**Merging into develop ≠ deploying production.** The release workflow only runs for annotated `portal-vX.Y.Z` tags and requires successful exact-commit checks. GitHub Actions is currently blocked by the private organization’s exhausted included compute and $0 budget (issue #80). Do not claim that any automatic test passed while runners execute zero steps.

Before approving actual university production: resolve critical/high manual test failures, verify original requirements with INAI, confirm safe deployment environment, database migration and backups, restore and rollback, real content ownership, privacy decisions, and operational responsibility.
## 5. Automated browser E2E audit (Playwright)

Run from the **host machine** against `http://localhost:3000` and `http://localhost:8000` (both reachable from the host and matching real-user browser behaviour). The Alpine frontend container cannot run Firefox/WebKit binaries, so do not run the audit from inside the container.

```bash
# Ensure the stack is running
docker compose up -d
docker compose logs --tail=20 frontend backend

# Install Playwright browsers once on the host (Chromium/Firefox/WebKit)
npx playwright install --with-deps chromium firefox webkit

# Run the audit for a single engine + desktop viewport
node frontend/scripts/browser-e2e-audit.mjs chromium

# Or run all engines sequentially
for engine in chromium firefox webkit; do
  node frontend/scripts/browser-e2e-audit.mjs "$engine"
done
```

> **NixOS note:** Playwright-downloaded binaries require glibc and fail with stub-ld under NixOS. Run the audit inside an FHS-compatible environment (e.g. `nix-shell` with `chromium`), or use a non-NixOS host / VM.

### Expected pass criteria
- Zero console errors
- Zero `pageerror` events  
- Zero network errors (no 5xx, no `net::ERR_*`)
- Zero broken images (`naturalWidth === 0`)
- Zero horizontal overflow (`scrollWidth > innerWidth + 1`)

### Artifact locations
- Test script: `frontend/scripts/browser-e2e-audit.mjs`
- The script uses the container's pre-installed Chromium at `/usr/bin/chromium` (or Firefox/WebKit from `~/.cache/ms-playwright/`).

### Seeded test accounts
| Role | Email | Password |
|---|---|---|
| Student | `test@inai.kg` | `password123` |
| Superadmin | `admin@inai.kg` | `AdminPass12345!` |

