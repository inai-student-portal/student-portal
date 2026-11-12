# INAI Student Portal — frontend

Current working source is in the repository's `develop` branch.

Stack: **Next.js 16**, **React 19**, TypeScript, Mantine, Tailwind CSS. The application uses the App Router and talks to FastAPI via `src/lib/api.ts`.

## Develop

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. For standalone local development set `NEXT_PUBLIC_API_URL=http://localhost:8000` in an ignored `frontend/.env.local`, and start the backend separately. A browser login requires an account provisioned by an authorized administrator.

## Quality checks

```bash
npx tsc --noEmit
npm run build
npm run test:e2e
```

The Playwright suite starts an isolated backend with disposable test users/SQLite. Do not run these fixtures against institutional data. Avoid building while `next dev` uses the same `.next` output directory; see `../scripts/build-frontend-isolated.sh` for Docker.

## Security and functionality

- Browser auth uses an **HttpOnly** JWT cookie, never browser-readable token storage.
- `src/proxy.ts` checks the authenticated backend identity before rendering student profile and admin routes; FastAPI enforces permissions on every protected API.
- New or recovered users must change operator-issued passwords before accessing private APIs.
- Club applications and resumes are stored server-side with moderation; private resumes are **not** publicly available to employers or visitors.
- Administrative CMS publication controls distinguish draft/archived content from public records.
- Public content and translations still require institutional review. CI green does not prove a real production deployment.

For deployment and operations start with [the root README](../README.md) and [staging runbook](../docs/production-deployment.md).
