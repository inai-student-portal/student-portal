#!/usr/bin/env python3
"""Small external-facing operational health monitor (Python standard library).

The site monitor runs on the HOST, not inside a monitored container. A second
independent uptime monitor must check the public URL from outside the host.
Never log HTTP response bodies, query strings, raw URLs or webhook credentials.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import ssl
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import (
    HTTPRedirectHandler, Request, build_opener, HTTPSHandler
)

ROUTES = (("/", "website"), ("/login", "login"), ("/health", "api"), ("/ready", "database_media"))
BACKUP_UNIT = "student-portal-backup.service"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _https_opener(ca_file: str | None = None):
    context = ssl.create_default_context(cafile=ca_file or None)
    return build_opener(HTTPSHandler(context=context), NoRedirect())


def check_http(origin: str, ca_file: str | None = None, timeout: float = 5) -> dict[str, str]:
    parsed = urlparse(origin)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("MONITOR_PORTAL_URL must be an HTTPS origin")
    if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("MONITOR_PORTAL_URL must not contain path/query/fragment")
    opener = _https_opener(ca_file)
    findings: dict[str, str] = {}
    for path, label in ROUTES:
        try:
            with opener.open(Request(origin.rstrip("/") + path, method="GET"), timeout=timeout) as response:
                findings[label] = "ok" if response.status == 200 else "unhealthy"
        except (HTTPError, URLError, OSError, TimeoutError, ValueError):
            findings[label] = "unhealthy"
    return findings


def backup_failed(unit: str = BACKUP_UNIT) -> bool:
    """systemctl returns 0 iff unit is in failed state."""
    try:
        run = subprocess.run(
            ["systemctl", "is-failed", "--quiet", unit],
            timeout=3, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            check=False,
        )
        return run.returncode == 0
    except (FileNotFoundError, OSError, subprocess.TimeoutExpired):
        # A missing systemctl is not an acceptable substitute for a backup
        # monitor on a real host; the backup-stamp freshness is still checked.
        return False


def check_backup(stamp_path: Path, max_age_hours: float, now: float | None = None,
                 unit_failed: bool = False) -> str:
    if unit_failed:
        return "failed"
    try:
        last_success = stamp_path.stat().st_mtime
    except OSError:
        return "missing"
    current = time.time() if now is None else now
    age = current - last_success
    return "ok" if 0 <= age <= max_age_hours * 3600 else "stale"


def evaluate(origin: str, stamp: Path, ca_file: str | None, max_age_hours: float,
             check_systemd: bool = True) -> dict[str, str]:
    findings = check_http(origin, ca_file=ca_file)
    findings["backup"] = check_backup(
        stamp, max_age_hours, unit_failed=check_systemd and backup_failed()
    )
    return findings


def send_webhook(webhook_url: str, event: str, failed: list[str]) -> None:
    """Payload contains only generic component labels; never user or request data."""
    url = urlparse(webhook_url)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        raise ValueError("MONITOR_ALERT_WEBHOOK_URL must be HTTPS")
    message = "Student Portal " + ("ALERT" if event == "alert" else "RECOVERED")
    message += ": " + (", ".join(failed) if failed else "all checks healthy")
    # text/content make this usable with common Slack/Discord incoming webhooks.
    # No URL, credentials, IP, user data, request IDs or error bodies are sent.
    data = json.dumps({
        "source": "student-portal", "state": event, "components": failed,
        "text": message, "content": message,
    }).encode("utf-8")
    request = Request(webhook_url, data=data, method="POST",
                      headers={"Content-Type": "application/json"})
    with _https_opener().open(request, timeout=8) as response:
        if not 200 <= response.status < 300:
            raise OSError("Alert receiver rejected notification")


def read_alert_state(state_path: Path) -> tuple[str, list[str]] | None:
    try:
        data = json.loads(state_path.read_text(encoding="utf-8"))
        state, components = data.get("state"), data.get("components")
        if state in ("healthy", "failing") and isinstance(components, list) and all(
            isinstance(item, str) for item in components
        ):
            return state, sorted(components)
    except (OSError, ValueError, TypeError):
        pass
    return None


def save_alert_state(state_path: Path, state: str, components: list[str]) -> None:
    state_path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd, temp_name = tempfile.mkstemp(prefix=".monitor-", dir=state_path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as output:
            json.dump({"state": state, "components": components}, output)
            output.flush()
            os.fsync(output.fileno())
        os.chmod(temp_name, 0o600)
        os.replace(temp_name, state_path)
    finally:
        if os.path.exists(temp_name):
            os.unlink(temp_name)


def run() -> int:
    parser = argparse.ArgumentParser(description="Student Portal operational probe")
    parser.add_argument("--check", action="store_true", help="Probe only; exit nonzero on failure")
    parser.add_argument("--alert", action="store_true", help="Send state-change alerts to configured webhook")
    parser.add_argument("--skip-systemd", action="store_true",
                        help="For isolated CI: check only the backup success stamp")
    args = parser.parse_args()
    if args.alert == args.check:
        parser.error("choose exactly one of --check or --alert")

    origin = os.environ.get("MONITOR_PORTAL_URL", "")
    stamp = Path(os.environ.get("MONITOR_BACKUP_STAMP", "/var/lib/student-portal/backup.last-success"))
    ca_file = os.environ.get("MONITOR_CA_FILE") or None
    state_path = Path(os.environ.get("MONITOR_STATE_FILE", "/var/lib/student-portal-monitor/state.json"))
    webhook = os.environ.get("MONITOR_ALERT_WEBHOOK_URL", "")
    try:
        max_age = float(os.environ.get("MONITOR_BACKUP_MAX_HOURS", "27"))
        if not 1 <= max_age <= 168:
            raise ValueError("backup max age out of range")
        if args.alert and not webhook:
            raise ValueError("a webhook is required for --alert mode")
        findings = evaluate(origin, stamp, ca_file, max_age, check_systemd=not args.skip_systemd)
    except (ValueError, OSError) as exc:
        print("monitor configuration error: " + type(exc).__name__, file=sys.stderr)
        return 2

    failures = sorted(name for name, state in findings.items() if state != "ok")
    state = "failing" if failures else "healthy"
    print(json.dumps({"state": state, "checks": findings}, sort_keys=True))
    if args.alert:
        previous = read_alert_state(state_path)
        if previous != (state, failures):
            try:
                # First clean run establishes a baseline; recovery notifications
                # only make sense after a previously recorded outage.
                if previous is not None or failures:
                    send_webhook(webhook, "alert" if failures else "recovered", failures)
                save_alert_state(state_path, state, failures)
            except (HTTPError, URLError, OSError, ValueError):
                print("alert delivery failed", file=sys.stderr)
                return 3
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(run())
