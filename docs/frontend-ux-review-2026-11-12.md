# Student Portal — public UI review after first local launch (12 Nov 2026)

**Current branch:** `fix/public-ux-responsive-i18n-20261112`, separate from `develop`.  
**Owner feedback:** too slow / repeated clicks, missing home block, poor responsive layout, unacceptable logo, RU-only despite RU/EN/KY/DE requirement.  
**Tracking:** [Issue #81](https://github.com/inai-student-portal/student-portal/issues/81).

## Confirmed code-level findings

1. `frontend/src/components/layout/Header.tsx` used hover-only category navigation and top-level paths `/applicants`, `/students`, `/alumni`, but no corresponding `page.tsx` exists. Category targets now point to verified subroutes. Browser behavior still requires manual confirmation.
2. Home `ProgramsBanner` renders an empty state on a newly initialized DB because publication-gated CMS has zero published programs. This protects draft material but leaves a large visual gap. A **local development only** showcase with three unmistakably labeled example cards now demonstrates the intended layout. Real published records take precedence; no demo data is stored in the DB or linked as official facts.
3. The previous news section used negative spacing and overlap; redesigned as a responsive grid without content overlapping. News/events without published records show honest empty states.
4. Hero, About, Reasons, Programs, News, Events and footer had fixed heights, oversized typography or gaps that did not fit narrow screens; adjusted these sections and tablet/mobile public navigation.
5. Header explicitly hid language switching. This branch adds a four-language public string dictionary, persisted selector and localized home/header/footer surface. **Other public pages, student account, admin forms and CMS content are NOT translated yet.** This is a technical foundation, **not** 4-language acceptance.
6. CSS loaded Google Fonts via `@import` in addition to `next/font/google`, potentially duplicating network requests; removed redundant CSS imports and use font variables.
7. Replaced existing header SVG with a **provisional typographic INAI wordmark**. The official institute brand owner must approve or provide the actual identity.

## Important performance distinction

The root Compose uses `npm run dev` / Next development server, which compiles routes on demand and is not representative of production responsiveness. The user's repeated-click symptom has not yet been reproduced under production-mode build; do not assume all latency is explained by development compilation. Measure actual route transitions, navigation correctness, network API failures and render latency on the user's machine. Do not make an unverified speed claim.

## Manual acceptance before merging / presenting to INAI

- At 320, 375, 390, 768, 1024, 1280 and 1440px, inspect each home block plus menu, search, fonts, hero CTA and cards: zero horizontal clipping.
- Click/tap each top-level and submenu route; single interaction must navigate or immediately open the intended menu; no 404.
- With empty database, all sections render informative states; when programs are published in CMS, only published active records appear, even on home; demonstration cards do not appear on production build.
- Switch language repeatedly RU / EN / KY / DE on desktop and mobile, navigate away/return/refresh; home, header and footer strings switch without loss of selection.
- Verify all current content provided by the CMS stays untranslated until institution-approved multilingual CMS publication is implemented. Do not present it as fully localized.
- Confirm no regressions in admin/student roles after locale provider integration; check backend auth and uploads.
- Test Next production-mode performance separately from development mode. Review any double-click/hover issues with screen recording and network timing.
- Replace temporary wordmark with approved logo asset after brand approval.

CI is currently unavailable due to the private GitHub organization's exhausted Actions budget. No automated build or Playwright proof is claimed on this branch. See #80.
