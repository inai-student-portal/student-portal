# Portal interface localization

The public site, sign-in, recovery, student profile, and administration use the
same Russian, English, Kyrgyz, and German interface preference. A validated
first-party locale cookie supplies the server-rendered language and metadata.
The earlier browser preference is migrated on first visit. Language changes
do not navigate away, reset a draft form, or change the values sent to the API.

## Strings and content

- Use the existing typed shell keys in `frontend/src/lib/i18n.ts` for shared
  navigation and homepage copy. Use `msg(source, ...values)` for page UI and
  form messages. Russian is the source string. Maintain the matching English,
  Kyrgyz, and German entries in `frontend/src/lib/messages/`.
- Use numbered placeholders for a whole message with values. Preserve the
  placeholder set in every language. Translate a selection's label, never the
  option value, role, status, slug or category sent to FastAPI.
- Known API errors have a presentation mapping in `api-messages.ts`. Keep the
  backend's HTTP contracts unchanged. Keep user-authored names, CVs and text
  out of the interface catalogs.
- Institutional policies, PDFs, quotations, biographies and CMS-authored
  records remain as published in their source language. Selected pages label
  this fallback. Multilingual CMS publishing and locale URLs / hreflang are
  separate release work and need editorial approval. Non-Russian catalog copy
  is an initial draft with manual review of key workflows, not institutional
  approval of all translations.

## Verification

Run `node scripts/check-localization.mjs`, TypeScript and the Next.js
production build from `frontend/`. Playwright's `localization.spec.ts`
covers language persistence between pages, signing in and the student profile,
admin draft preservation and stable API category values, validation, and
searching localized public navigation titles.
