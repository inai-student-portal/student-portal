# SP-014 — CMS publication lifecycle

This first production-hardening slice targets database-backed public visibility rather than a redesign.

## Content state
- News: `draft`, `published`, `archived`; only active published news whose `publish_date` is null or <= current UTC appears in public list, ID and slug endpoints. Existing published records with null publication dates remain visible. A future publication date is a scheduled release; no separate cron is required for visibility.
- Events: draft / published / archived are separate from `event_date` (the event occurs at that date, but publication controls visibility). Public endpoints return only active published events.
- CMS pages: both `content_blocks` and menu fields `show_in_menu`, `menu_location`, `menu_order` are saved on create, remain editable and only active/published pages can appear in public slug and navigation endpoints.
- Programs and documents require `is_active` and `is_published` for public visibility; soft deletion hides records and does not delete historical database rows.
- Teachers and partners are displayed publicly only while active. Their public records have no draft/publish flag in the current schema: this is a deliberate functional difference requiring customer confirmation if editorial approval is needed.

## CI and acceptance
`backend/tests/test_sp014_cms_lifecycle.py` checks actual FastAPI endpoints against isolated SQLite DB, including draft visibility, future news, publish, update, archive and admin-only mutations. Existing Chromium, PostgreSQL and production frontend jobs must continue passing.

## Remaining deliverables
Visual browser coverage for all seven CMS editors, explicit editorial acceptance/UAT, content migration, link/image checks, canonical slugs and stakeholder-confirmed publishing workflow. Do not close all of SP-014 based only on an API regression suite.
