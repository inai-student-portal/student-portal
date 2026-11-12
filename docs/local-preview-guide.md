# Student Portal — free local production-mode preview

**Purpose:** assess real navigation responsiveness of a compiled Next.js standalone build rather than the slower on-demand route compilation of `next dev`. This is **not production deployment** and does not replace QA or institute approval.

## Preconditions

macOS with OrbStack and Docker Compose. Repo checked out at `fix/public-ux-responsive-i18n-20261112` or the eventual merged `develop` and local ignored `backend/.env` containing a nonempty `SECRET_KEY`. This stack reuses the `backend/student_portal.db` development SQLite database if present, so **back up the file first**. Do not use university data.

```bash
cd ~/Developer/student-portal

# Stop the existing dev containers that own port 3000; this does NOT delete volumes.
docker compose stop

# One-time backup of your existing local SQLite database.
if [ -f backend/student_portal.db ]; then
  cp -p backend/student_portal.db "backend/student_portal.db.before-preview-$(date +%Y%m%d-%H%M%S)"
fi

docker compose -p student-portal-preview -f docker-compose.preview.yml up --build -d
docker compose -p student-portal-preview -f docker-compose.preview.yml ps
```

Open **http://localhost:3000**. API Swagger is **http://localhost:3000/docs** through the preview gateway. The gateway binds only `127.0.0.1:3000`, so it is not publicly available through your network.

```bash
curl -I http://localhost:3000
curl -I http://localhost:3000/docs
docker compose -p student-portal-preview -f docker-compose.preview.yml logs --tail=80 frontend backend gateway
```

First build still installs dependencies and compiles Next; only **page navigation after the build** should be compared. Do not claim improved performance without actual measurements. To stop the preview and return to development:

```bash
docker compose -p student-portal-preview -f docker-compose.preview.yml down
docker compose up -d
```

**Never run `docker compose down -v`, `docker volume prune`, delete `backend/student_portal.db`, or run E2E seed against your actual development database.**

## Expected constraints

- Preview uses the same local origin for API and web UI through Caddy and a compiled frontend.
- The site still lacks reviewed official institutional CMS translations and content.
- Clearly labeled demo program cards appear **only** in development mode (`next dev`), not in this production-mode preview; here unpublished programs show an honest empty state.
- If backend fails, inspect its logs and the database compatibility path; a container reporting `Up` alone does not prove API readiness.
