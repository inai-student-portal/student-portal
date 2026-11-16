# INAI Student Portal — MVP v1.0 scope and handoff

**Recorded:** 16 November 2026  
**Status:** internal MVP candidate / local demonstration, **not** an approved production release  
**Source:** `fix/public-ux-responsive-i18n-20261112` (PR #82), targeting `develop`  
**Target audience:** development team and INAI reviewers in a controlled, non-public demonstration

## Definition of the MVP

The MVP is a working, reviewable portal with the following scope:

1. Public website: homepage, INAI information pages, admissions, programs, teachers, partners, news, events, documents, contacts and published-only public search.
2. Account access: one staff-provisioned login, secure HttpOnly session, logout/revocation, initial-password rotation, operator recovery and server-enforced role permissions. No employer login and no public self-registration.
3. Student account: profile and authorized personal edits, read-only academic fields, club application/cancellation/membership, private resume submission and review status.
4. Administration: user create/edit/deactivate/reactivate, password reset, CMS create/edit/publish/archive for agreed entities, club administration and applications, resume moderation, public contact/site settings and controlled media.
5. Language preference: Russian, English, Kyrgyz and German **for interface strings**. Institutionally authored CMS records, PDFs and policies stay in their published source language pending editorial localization.
6. Reproducible local demo with isolated disposable data and an example PDF publication/unpublication sequence, per `docs/demo-guide.md`.

The MVP does **not** promise that every static informational section is backed by CMS, that all institutional content has been approved, or that the portal is publicly hosted.

## Evidence and release boundary

- Prior automated evidence recorded in `docs/full-product-qa-acceptance.md`: isolated integration tests on 13 November passed **103 backend SQLite tests**, **3 PostgreSQL-only tests separately**, and **94/94 Chromium E2E** at the tested revision. Later commits added localization, UI/demo assets and source-based sample content, so these results must **not** be represented as an exact-head pass.
- **Manual QA:** on 16 November, the project maintainer reported that a teammate completed functional checking and fixed the issues found. No independently submitted acceptance report, reviewer approval or tested SHA is yet recorded in GitHub. Treat this as a team report, not evidence of institutional acceptance.
- Hosted GitHub Actions are intentionally `workflow_dispatch`-only after private-organization budget issues. CI green is **not** claimed for this MVP candidate.
- The frozen candidate is suitable for local internal walkthroughs after a quick smoke on its exact SHA. Use synthetic accounts and the published-source demo snapshot, never private student or university production data.
- The provisional wordmark and draft translations are **not** approved official branding/wording. Secure written approval before presenting the portal as an official university service.

## Quick local rehearsal

From a current checkout of the MVP source branch (or merged `develop`), with Docker/OrbStack running:

```sh
docker compose -f docker-compose.demo.yml up --build -d --wait
```

Open `http://127.0.0.1:3001`; verify guest homepage, language selector and program/news pages, then sign in with **disposable demo credentials from the demo guide** to show admin publication, student actions and private PDF access. Full workflow: `docs/demo-guide.md`. This stack is loopback-only and uses a separate ephemeral SQLite database.

If a production build or smoke fails, fix the release candidate before demo. Do not quietly widen scope with unapproved features. Never use destructive volume commands on any persistent data.

## MVP acceptance / handoff record

| Item | Current record |
| --- | --- |
| Source code review and PR #82 | Pending final reviewer decision / merge |
| Functional manual QA | Reported complete by maintainer, 16 Nov; exact commit and written results not attached |
| Latest-source build / E2E | Not independently verified on latest HEAD |
| UI/content presentation | Local demo prepared; final INAI brand/editorial approval not claimed |
| Staging / production | Explicitly deferred |
| Main-branch publication | Not performed; legacy `main` has a separate history |

For any subsequent claim of signed-off MVP, attach tested SHA, the tester's PASS/FAIL/BLOCKED outcomes, a reproducible smoke result and who approved the visual/content demo.

## Deferred until INAI server and formal release preparation

1. Confirm an approved staging hostname/host, network boundary, DNS and real HTTPS, and provision dedicated secrets and staff accounts.
2. Verify PostgreSQL/Alembic, private media persistence, migration or creation of authorized real content, session/CSRF/security headers, privileges, MFA and rate-limit behavior behind the real reverse proxy.
3. Configure encrypted **offsite database + media backups**, independently rehearse restore, and review retention, rollback and incident response.
4. Enable independently runnable exact-commit CI/release checks and test deployment/recovery; do not use the old GitHub `main` branch without an explicit repository-history migration decision.
5. Measure real performance/abuse resilience and complete mobile/desktop, keyboard, screen reader and cross-browser accessibility checks in staging.
6. Approve institutionally correct content, images, official logo, links and editorial ownership; finalize resume consent, deletion/retention and access policy.
7. Implement and review locale-specific CMS publishing and SEO URLs/hreflang if required for the official launch; the MVP's translated UI alone is not multilingual CMS approval.
8. Obtain written INAI acceptance, select on-call ownership and execute a controlled production release.

**Do not** tag a `portal-v*` production release or deploy on university infrastructure on the strength of this MVP handoff alone.
