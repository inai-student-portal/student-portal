"""Monitor alerts and backup-staleness tests: no network or real infrastructure."""
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import patch

SOURCE = Path(__file__).resolve().parents[1] / "portal_monitor.py"
spec = importlib.util.spec_from_file_location("portal_monitor", SOURCE)
monitor = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(monitor)


class MonitorTests(unittest.TestCase):
    def test_backup_absent_stale_newer_than_now_and_failed_unit(self):
        with tempfile.TemporaryDirectory() as folder:
            stamp = Path(folder) / "backup.last-success"
            now = 1_700_000_000.0
            self.assertEqual(monitor.check_backup(stamp, 27, now), "missing")
            stamp.write_text("")
            os.utime(stamp, (now - 3600, now - 3600))
            self.assertEqual(monitor.check_backup(stamp, 27, now), "ok")
            self.assertEqual(monitor.check_backup(stamp, 27, now, unit_failed=True), "failed")
            self.assertEqual(monitor.check_backup(stamp, 27, now + 28 * 3600), "stale")
            self.assertEqual(monitor.check_backup(stamp, 27, now - 3700), "stale")

    def test_only_valid_https_origin_is_allowed(self):
        for url in ("http://portal.example.org", "https://portal.example.org/path",
                    "https://u:p@portal.example.org", "https://portal.example.org/?key=private"):
            with self.assertRaises(ValueError):
                monitor.check_http(url)
        with self.assertRaises(ValueError):
            monitor.send_webhook("http://alerts.example.org/token", "alert", ["api"])

    def test_health_checks_and_database_media_failure_are_independently_reported(self):
        class FakeResponse:
            status = 200
            def __enter__(self): return self
            def __exit__(self, *args): return None

        class FakeOpener:
            def open(self, request, timeout):
                if request.full_url.endswith("/ready"):
                    raise monitor.HTTPError(request.full_url, 503, "unavailable", {}, None)
                return FakeResponse()

        with patch.object(monitor, "_https_opener", return_value=FakeOpener()):
            checks = monitor.check_http("https://portal.example.org")
        self.assertEqual(checks, {
            "website": "ok", "login": "ok", "api": "ok", "database_media": "unhealthy",
        })

    def test_alerts_deduplicate_then_notify_on_changed_failure_and_recovery(self):
        with tempfile.TemporaryDirectory() as folder:
            state_file = Path(folder) / "state.json"
            stamp = Path(folder) / "backup-success"
            stamp.write_text("")
            sent = []
            findings = {"website": "ok", "login": "ok", "api": "unhealthy",
                        "database_media": "ok", "backup": "ok"}

            def record(_, event, failed):
                sent.append((event, failed))

            env = {
                "MONITOR_PORTAL_URL": "https://portal.example.org",
                "MONITOR_ALERT_WEBHOOK_URL": "https://alerts.example.org/secret",
                "MONITOR_STATE_FILE": str(state_file),
                "MONITOR_BACKUP_STAMP": str(stamp),
            }
            with patch.dict(os.environ, env), patch("sys.argv", ["portal_monitor.py", "--alert"]), \
                 patch.object(monitor, "evaluate", side_effect=lambda *args, **kwargs: findings), \
                 patch.object(monitor, "send_webhook", side_effect=record):
                self.assertEqual(monitor.run(), 1)
                self.assertEqual(monitor.run(), 1)
                self.assertEqual(sent, [("alert", ["api"])])
                findings["backup"] = "stale"
                self.assertEqual(monitor.run(), 1)
                self.assertEqual(sent[-1], ("alert", ["api", "backup"]))
                findings["api"] = "ok"
                findings["backup"] = "ok"
                self.assertEqual(monitor.run(), 0)
                self.assertEqual(sent[-1], ("recovered", []))
                self.assertEqual(len(sent), 3)
            self.assertEqual(json.loads(state_file.read_text()), {
                "state": "healthy", "components": [],
            })
            self.assertEqual(state_file.stat().st_mode & 0o777, 0o600)

    def test_failed_delivery_is_retried_without_marking_alert_as_delivered(self):
        with tempfile.TemporaryDirectory() as folder:
            state_file = Path(folder) / "state.json"
            env = {
                "MONITOR_PORTAL_URL": "https://portal.example.org",
                "MONITOR_ALERT_WEBHOOK_URL": "https://alerts.example.org/secret",
                "MONITOR_STATE_FILE": str(state_file),
            }
            failing = {"website": "unhealthy", "login": "unhealthy",
                       "api": "unhealthy", "database_media": "unhealthy", "backup": "missing"}
            with patch.dict(os.environ, env), patch("sys.argv", ["monitor", "--alert"]), \
                 patch.object(monitor, "evaluate", return_value=failing), \
                 patch.object(monitor, "send_webhook", side_effect=OSError("no route")) as send:
                self.assertEqual(monitor.run(), 3)
                self.assertEqual(monitor.run(), 3)
                self.assertEqual(send.call_count, 2)
                self.assertFalse(state_file.exists())

    def test_alert_mode_requires_notification_endpoint(self):
        with patch.dict(os.environ, {"MONITOR_PORTAL_URL": "https://portal.example.org",
                                     "MONITOR_ALERT_WEBHOOK_URL": ""}), \
             patch("sys.argv", ["monitor", "--alert"]):
            self.assertEqual(monitor.run(), 2)

    def test_backup_success_stamp_is_only_updated_after_successful_systemd_job(self):
        unit = (SOURCE.parents[1] / "systemd" / "student-portal-backup.service").read_text()
        self.assertIn("ExecStartPost=/usr/bin/touch", unit)
        self.assertIn("ExecStart=/usr/bin/flock", unit)
        self.assertIn("StateDirectory=student-portal", unit)


if __name__ == "__main__":
    unittest.main()
