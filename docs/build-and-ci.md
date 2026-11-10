# SP-003 / SP-004: reproducible build and checks

## Development (existing Compose)
```bash
docker compose up --build -d
```
**Warning:** the existing `develop` startup command creates an admin using a known password. Do not expose the current development environment or use it in production. SP-005 tracks replacing that behavior.

## Production build check without disrupting `next dev`
**Do not** run `docker compose exec frontend npm run build` against the running development container. Both `next dev` and `next build` write into `.next`, and the first reported failure on 2026-11-10 was produced that way.

Run instead:
```bash
sh scripts/build-frontend-isolated.sh
```

This uses a temporary container with a separate anonymous `/app/.next` volume and overrides `NODE_ENV=production`. It does **not** make the existing development configuration production-ready.

If it fails, record the first error and the failing route, investigate the actual application dependency/layout issue, and fix it; do **not** disable type checking or linting to force success.

## CI
`.github/workflows/ci.yml` checks backend Python compilation, available regression tests, frontend TypeScript and production build. CI must be green on a pull request before merging. SP-004 will add broader pytest/E2E coverage after the initial smoke gates.

## Current status
These checks are newly added and **have not yet been confirmed green**. CI results are the acceptance evidence, not the presence of this document.
