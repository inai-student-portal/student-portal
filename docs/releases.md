# Student Portal — immutable releases and schema-safe rollback (Stage 10/11)

**Status: release tooling candidate, NOT a production deployment.**
The portal is currently deployed only in disposable CI. This process must
first be rehearsed on the university-approved staging host with synthetic
records and an approved incident owner.

## Release chain

1. Merge a reviewed change to `develop` after **Student Portal CI**,
   **Chromium E2E**, and **Production container smoke** all pass on the exact
   commit. A maintainer approves the version and records the UAT scope.
2. A release maintainer creates a **protected, annotated** semantic tag such
   as `portal-v1.0.0` at that approved commit. Protect release tags in the
   repository/organization rulesets, limit write access and prevent force
   updates; GitHub settings are **not** changed by adding this code.
3. `.github/workflows/publish-release.yml` requires an annotated tag with
   strict `portal-vX.Y.Z` syntax and ancestry in `develop`. It publishes
   backend, standalone frontend and encrypted-backup worker images to private
   GHCR with BuildKit provenance and SBOM, then verifies pushed image digests.
4. GitHub Actions publishes the **nonsecret**
   `student-portal-release.json` artifact containing the tag, full source
   commit, Alembic head and **three immutable sha256 image references**.
   Do not use mutable `:latest` or semver tag as the deployment source.
5. An authorized operator downloads the artifact, verifies its GitHub
   workflow/run/tag/source commit and ownership, then uses the controlled
   `deploy/release/release.py` script on staging.

No GitHub Action uses SSH or automatically deploys to an INAI host.
The workflow needs organization settings allowing
`GITHUB_TOKEN` to publish private GHCR packages. Grant *packages:write*
only to the release workflow, and apply environment approvals/rulesets
for release authorization. Keep images private until explicitly approved.

### Validate and publish a tagged candidate (maintainer)

```sh
git fetch origin develop --tags
git checkout develop
git pull --ff-only origin develop
# Only tag an exact commit whose required checks have succeeded:
git tag -a portal-v1.0.0 -m "INAI Student Portal release candidate v1.0.0"
git push origin portal-v1.0.0
```

Verify the corresponding **Publish immutable Student Portal release images**
GitHub Actions run passed and securely retrieve its release artifact. Check
the tag/SHA/digests against the expected audited release source.
Publication is not a deployment or institutional production approval.

## Upgrade a staging host from a running baseline

**Prerequisites:** running PostgreSQL/Next/FastAPI/Caddy stack from
`docs/production-deployment.md`, protected `.env.production` and backup
worker credentials, a successful recent **offsite** DB+media backup,
successful independent restoration rehearsal, approved maintenance window,
and Docker authenticated to the GHCR private registry **for the SAME OS
identity performing deploy**. Avoid putting registry tokens in shell history.

`release.py` is a Python 3 (standard library) host-side tool. It validates
the registry namespace, exact digests, full source commit, tag and Alembic
revision and checks the last successful backup timestamp. It forbids
publication of backend/frontend/backup host ports or Docker builds in the
release-specific Compose override. All images are explicitly pulled **by
digest** before any change; Compose never builds them during deployment.

```sh
# Inspect artifact metadata without Docker/network or DB mutations:
python3 deploy/release/release.py inspect \
  --manifest /opt/student-portal/releases/student-portal-release.json

# The service and backup timer must already be operating on staging:
test -f /var/lib/student-portal/backup.last-success
# A separately authorized, reviewed operator executes the guarded release:
sudo python3 deploy/release/release.py apply \
  --manifest /opt/student-portal/releases/student-portal-release.json
```

If `sudo` is used, ensure **root** has approved read-only GHCR credentials
using a properly protected Docker credential store. Alternatively, grant
the scoped operator appropriate Docker access without `sudo` and use a
protected `--state-dir` owned by that account. Docker access is effectively
host-root; restrict it accordingly. Restrict release manifest and runtime
state directory permissions; they contain no passwords but are
security-sensitive operator instructions.

`apply` checks the backup freshness before touching services, requires
the running database to have exactly one Alembic revision, and explicitly
runs the candidate image's `alembic upgrade head` before restarting the
application. **If the target's Alembic head differs from the live DB, it
refuses deployment unless the operator explicitly passes
`--approve-schema-change` after reviewing the migration scripts,
backups and compatibility**. For example, only after the separate
schema-change review:

```sh
sudo python3 deploy/release/release.py apply \
  --manifest /opt/student-portal/releases/student-portal-release.json \
  --approve-schema-change
```

It refuses an unexpected post-migration revision. After the
update, it checks the **real** TLS-valid portal `/`, `/login`, `/health`
and `/ready`, without following redirects (all must return 200).
Only after all four are healthy does it atomically store
`current.json` and `previous.json` under
`/var/lib/student-portal-release`. No passwords or certificate secrets
are included in these JSON manifests.

**Schema caution:** before running `apply`, review all Alembic migrations
for additive/backward compatibility and confirm a complete restoration
plan. A fresh backup is mandatory but cannot replace a migration audit.

### Revert a bad application release

```sh
# First isolate the incident and determine whether a schema change happened.
# Rollback always uses the operator state saved after the last SUCCESSFUL update:
sudo python3 deploy/release/release.py rollback
```

The script **refuses rollback** unless the *live* `alembic_version` exactly
equals the previous successful image's recorded Alembic head. The rollback
runs Compose with `--no-deps` and **never invokes old migration images**,
does not downgrade DB schema, does not clear named DB/media/certificate
volumes, and only updates the current release marker after HTTPS checks.

If a newly attempted release FAILED health checks before being recorded
as successful, first restore the **last known good current release**:

```sh
sudo python3 deploy/release/release.py recover
```

`recover` keeps the current/previous history unchanged, refuses if its image
does not match the live Alembic revision, never calls old migrations, and
checks HTTPS health before reporting success. This is distinct from
`rollback`, which intentionally switches to the *previous* successful
release. If the failed rollout changed the database schema, `recover` is
also refused until a separately approved compatible forward repair.

If a release changed the schema, **do not force rollback**. Use an approved
forward fix or a separate authorized, tested DB+media restoration process
against an isolated copy, with outage/change control. Do not attempt an
Alembic downgrade or destructive `docker compose down -v` as a shortcut.
An identical revision permits attempting rollback but does NOT prove older
code is semantically compatible: operator UAT and schema compatibility
review are still required. If a deploy fails after migration, previous
release metadata is preserved and an on-call engineer decides the recovery
path; the script does not auto-rollback into a potentially incompatible DB.

## What CI proves

The Production container smoke validates the digest-only Compose override
with synthetic hash references, confirms that release services have **no
build** sections/host ports, and tests the guard against stale backup,
foreign/mutable image references, mismatched Alembic heads and unsafe
rollback. Existing production smoke separately starts real local-build
containers, exercises HTTPS/role boundaries, encrypted backup/restore and
alert monitoring.

The release-publishing workflow itself runs **only on an authorized
release tag**, not on each PR; a green PR CI cannot prove the registry
publishing permissions or private GHCR pull on the institution's host.
Those require a controlled staging publication/rehearsal.

## Required sign-off before production

- [ ] Organizational release tag rulesets and protected branch / reviewers
- [ ] GHCR private publishing allowed, credentials and package retention
- [ ] Release artifact verification and trusted operator with restricted Docker
- [ ] Approved DNS/HTTPS host, monitoring/webhook owner and external uptime
- [ ] Actual encrypted offsite DB+media backups and independent restore drill
- [ ] Schema-compatibility review, tested staging rollout **and rollback**
- [ ] Post-release performance, roles, security, mobile and UAT validation
- [ ] Explicit INAI approval for public launch and incident-response owner

No production server or real student data is accessed by these files.
