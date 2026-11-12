# Student Portal — production/staging container baseline (SP-003)

**Status: deployment candidate; NOT an approved INAI production release.**

This is a separate production Compose stack. The existing
`docker-compose.yml` and PostgreSQL development overlay are left intact.
Use disposable staging data until the university authorizes its release.

## Architecture and exposure

- Caddy terminates HTTPS on ports 80/443 and automatically obtains/renews
  certificates for a real DNS domain. Caddy routes `/api/*`, `/uploads/*`,
  `/health`, and `/ready` to FastAPI. Remaining requests reach Next.js.
- The browser and both APIs share **one origin**; the HttpOnly auth cookie
  is not sent to an unrelated domain. Next.js uses the private
  `INTERNAL_API_URL=http://backend:8000` to validate protected routes.
- FastAPI, Next.js, the migration job, and PostgreSQL **have no published host
  ports**. Only the gateway can receive public requests. The database lives
  on a separate internal Docker network.
- FastAPI runs as a nonroot user without `--reload`. Next.js uses a compiled
  standalone server without `next dev` or host-source bind mounts.
- Named volumes hold PostgreSQL data, uploaded media, and Caddy certificates.
  A normal `docker compose down` does not delete them.
- Caddy's private application-network IP is fixed to `172.30.52.10`.
  Uvicorn trusts forwarded client IPs **only from this address**, not
  arbitrary Internet-supplied X-Forwarded-For headers. If this subnet
  conflicts with the hosting provider, the operator must update **both**
  the network/address and Uvicorn trusted-IP setting in the Compose file,
  then retest throttling and secure cookies.

## Preparation on a staging Linux host

Requirements: Docker Engine + Compose V2, available ports 80/443 TCP
(and preferably 443 UDP), a DNS A/AAAA record pointing to this host, and
working outbound HTTP(S) for certificate issuance. Configure host firewall to
block direct access to database and container service ports.

```bash
git clone -b develop <authorized-private-repository-clone-url>
cd student-portal
cp .env.production.example .env.production
chmod 600 .env.production
```

**Do not commit or paste `.env.production` into a PR or chat.** Set:

- `PORTAL_DOMAIN`: staging hostname without protocol, path or trailing slash
- `ACME_EMAIL`: the institute's certificate/contact mailbox
- `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD`: dedicated, URL-safe,
  randomly generated database credentials (the DSN is composed by Compose;
  percent-encode any non-URL-safe characters or use only URL-safe characters)
- `SECRET_KEY`: stable, random JWT signing key (at least 32 chars)
- `MFA_ENCRYPTION_KEY`: stable Fernet key, generated once using
  `python3 -c 'import base64,os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())'`.

Back up the JWT and MFA keys separately in an authorized secrets manager.
Losing the MFA key prevents decryption of enrolled staff TOTP seeds; rotating
the JWT key revokes all old sessions and invalidates outstanding recovery
codes. Never use the disposable test values from GitHub Actions on a real host.

### Install and verify

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml config --quiet
docker compose --env-file .env.production -f docker-compose.prod.yml build
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --wait
docker compose --env-file .env.production -f docker-compose.prod.yml ps

# The backend checks its database connectivity and persistent media volume:
curl -fsS "https://STAGING_HOSTNAME/health"
curl -fsS "https://STAGING_HOSTNAME/ready"
# Never print secrets in logs or share database backups.
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T backend alembic current
```

The migration container must complete `alembic upgrade head` before the
API starts. On a new staging database there should be no seeded admin
password. Provision first admin/superadmin only through an approved operator
process; do not edit source code to insert an exposed default credential.

### What happens to development data?

**Nothing automatically.** The production stack has separate volumes.
It does not copy legacy SQLite databases or `backend/uploads`.
Do not start with live records until completing the approved inventory,
snapshot and copy/reconciliation process in `docs/database.md` and
`docs/media.md`. A newly mounted media volume can mask old host uploads;
preserve the source files.

### Encrypted offsite backups and restore rehearsal

The optional `backup` service uses PostgreSQL custom-format `pg_dump` and
restic encryption for a **single snapshot of the DB dump and all media**.
It is not started by normal `compose up`; install/enable the daily
systemd timer only after the institute provisions an approved offsite
repository and verifies an independent restore.

See **`docs/backup-restore.md`** for credential custody, explicit
repository initialization, scheduled execution, the isolated
`restore-db` rehearsal, retention and limitations. This backup mechanism
must be tested with the real staging provider: CI only tests synthetic
snapshots in a disposable local encrypted repository.

### Release and rollback

For synthetic CI and initial staging bootstrap, the base Compose stack
still builds local images. For controlled reviewed versions, use the
**digest-only GHCR image overlay** and operator-side guarded deployment
described in **`docs/releases.md`**. `publish-release.yml` generates an
immutable-digest manifest from a protected annotated release tag, and
`release.py` validates backup age, schema compatibility and HTTPS health
before marking a release successful. It does **not** deploy from GitHub
automatically. No Alembic downgrade or automatic DB/media restoration is
performed during rollback.

Releases should be done from a reviewed commit after staging/UAT, with
verified encrypted PostgreSQL **and media** backups and a clearly owned
maintenance window. Do not use `docker compose down -v` outside disposable
CI tests: it deletes persistent volumes.

## Production exit criteria (not yet claimed)

- [ ] DNS, valid TLS certificate, cookies/CORS/CSRF behind the actual proxy
- [ ] Server hardening, secret management, trusted client-IP verification
- [ ] Staging data persistence across restart, site/admin/mobile journeys
- [ ] User provisioning, institutional staff TOTP enrolment and recovery
- [ ] Encrypted scheduled offsite DB **and media** backups, restore rehearsal,
      monitored failures, agreed retention, RPO and RTO
- [ ] Traffic/performance and abuse testing under expected simultaneous users
- [ ] Centralized logs, monitoring, alerting and on-call owner
- [ ] Immutable release images and tested rollback, disaster recovery
- [ ] Real-data migration/retention/privacy policy, if applicable
- [ ] Institutional UAT and explicit written approval

A green GitHub production-container smoke proves only that **a disposable
synthetic stack** built, started and served checks. It is not evidence of
successful deployment to an actual university server or restored production
data.
