# Student Portal — monitoring, alerting and incident response (SP-003 / Stage 11)

**Status: code and CI-tested monitoring baseline, NOT a deployed monitoring
service.** On-host probes cannot detect total server/network failure. Deploy
a *separate external* HTTPS uptime check through the university's monitoring
provider or an independently hosted service before public release.

## What is checked

Every 5 minutes, the host monitor probes the public HTTPS origin with normal
TLS certificate validation and a 5-second timeout per route:

| Check | Route or source | Alert trigger |
| --- | --- | --- |
| Website | `GET /` | non-200, TLS or connection error |
| Login page | `GET /login` | non-200, TLS or connection error |
| API process | `GET /health` | non-200, TLS or connection error |
| Database + media volume | `GET /ready` | non-200, failed database query or unwritable media |
| Encrypted backups | `systemctl is-failed student-portal-backup.service` and `backup.last-success` | failed unit, missing success marker or marker older than 27 hours |

The timestamp file `/var/lib/student-portal/backup.last-success` is touched
**only by `ExecStartPost` of the successful backup systemd service**. A
failed job never updates it. Startup without any successful backup is
reported as unhealthy, not silently assumed healthy. This checks that the
systemd job completed, not that an independent offsite restore will work:
regular offsite recovery drills are still mandatory.

The monitor uses an operator-configured incoming HTTPS webhook for alerts.
It deduplicates repeated states (including the set of failing components)
and sends a recovery message when **all** checks pass. Failed notification
delivery returns a nonzero exit code and is retried on the next timer.
The first *healthy* invocation initializes its state without sending a
misleading recovery message.

Notifications contain only generic component labels; no usernames, IPs,
request IDs, page paths, credentials, response bodies or student data.
The webhook URL is treated as a secret and never logged.

## Install on the staging host

Requirements: Python 3 from the operating system, `systemd`, Docker Compose
backup setup from `docs/backup-restore.md`, public HTTPS with a valid cert,
and a tested, owned incident notification channel (e.g. Slack or Discord
incoming webhook). This example assumes the approved clone is located at
`/opt/student-portal`.

1. Copy `.env.monitor.example` to `.env.monitor` and `chmod 600` it.
   Supply `MONITOR_PORTAL_URL=https://STAGING_FQDN` and
   `MONITOR_ALERT_WEBHOOK_URL=https://...`. Never copy these into
   `.env.production` or commit them.
2. Set `MONITOR_BACKUP_MAX_HOURS=27` for a daily backup at ~02:30 with
   jitter and recovery headroom. Agree a separate escalation for high RPO
   urgency. On first launch, an unconfigured backup or missing success
   marker **must** trigger an alert.
3. Install the unit files from `deploy/systemd/`. The monitor runs with
   `DynamicUser=yes`, its own persistent protected state directory, a
   read-only system view and no new privileges.
4. Perform a synthetic failure simulation in **staging**, not production:
   temporarily probe a non-responding staging endpoint, confirm alert
   delivery to the responsible team, then restore and confirm recovery.
   Deliberately test a stale backup success marker in an isolated copy.

```sh
sudo cp deploy/systemd/student-portal-monitor.service /etc/systemd/system/
sudo cp deploy/systemd/student-portal-monitor.timer /etc/systemd/system/
sudo cp deploy/systemd/student-portal-backup.service /etc/systemd/system/
sudo cp deploy/systemd/student-portal-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload

# Run first in probe-only mode (read-only checks, no alerts/state changes):
MONITOR_PORTAL_URL=https://STAGING_FQDN \
  python3 deploy/monitor/portal_monitor.py --check

# Confirm real webhook delivery in staging; only then enable the timer:
sudo systemctl start student-portal-monitor.service
sudo systemctl enable --now student-portal-monitor.timer
sudo systemctl enable --now student-portal-backup.timer
systemctl list-timers 'student-portal-*'
```

**Do not enable the backup timer until** the offsite restic repository
and isolated restore are checked with approved credentials. For staging
with private certificate authorities, configure `MONITOR_CA_FILE` as an
absolute path to an explicitly trusted CA (never disable certificate
validation). The CI smoke uses the disposable localhost Caddy CA.

### Logs and request correlation

FastAPI emits single-line JSON request records containing:
`event`, `request_id`, **route template**, method, status and duration
in milliseconds. Requests echo a valid client `X-Request-ID` or generate
a new ID for invalid/missing values. No raw URL/query, IP, cookies, body
or authorization headers are logged. Uvicorn's potentially sensitive
raw-path access logs are **disabled in production Compose**. Ensure the
host logging pipeline also redacts values from its own reverse-proxy
logs before centralizing them.

Caddy's raw HTTP access logs are deliberately disabled in this
production configuration, since they could expose search terms and private
file names. Only redacted structured application request logs should be
centralized; do not forward unreviewed logs to third-party providers.
Retain records only for the university-approved period. Rate and p95
dashboards require an
approved metrics backend; JSON timing logs alone are **not proof** of
the NFR p95 target. Alerting for disk capacity, CPU, RAM, TLS expiry,
database saturation and real end-user availability still requires the
hosting provider's monitoring system.

## Escalation and ownership (must be filled by INAI)

| Field | Required decision |
| --- | --- |
| Primary on-call | Institute-appointed person/team and backup contact |
| Notification destination | Institute-controlled webhook channel (secrets vault) |
| Acknowledgement time | Response SLA/working-hours policy |
| External uptime monitor | Independent service and escalation to on-call |
| Backup owner | Confirms daily jobs, weekly snapshot audits, monthly restore |
| Data protection officer | Authorizes access to private logs and restored data |
| RPO / RTO | Proposal in TZ: 24h / 4h, to be agreed and measured |

**Suggested incident sequence:** acknowledge alert; identify which route/
backup check failed; inspect only required redacted request IDs and
container/host health; isolate an unsafe release if necessary; if data
integrity is at risk use the approved backup/restore playbook; notify
the named owner; preserve minimal audit evidence; complete a
post-incident review and update the runbook.

## Release-gate limitations

- No real server, external uptime service, offsite provider or Slack/Discord
  integration has been provisioned by these files.
- A working healthcheck cannot prove that backup contents are recoverable.
- An on-host process/timer cannot alert if the entire host disappears.
- The production application has not yet met a measured 99.5% uptime SLO,
  latency/load SLO, data-retention sign-off or university UAT.
- Do not mark the operations stage accepted until a real staging failure
  and recovery alert have been witnessed by the designated operators.
