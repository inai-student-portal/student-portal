"""Offline release/rollback policy tests; never run Docker or touch live data."""
import importlib.util
import json
import os
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
import tempfile
import time

SOURCE = Path(__file__).resolve().parents[1] / "release.py"
spec = importlib.util.spec_from_file_location("portal_release", SOURCE)
release = importlib.util.module_from_spec(spec)
assert spec.loader
spec.loader.exec_module(release)


def manifest(tag="portal-v1.2.3", head="0007_staff_totp_mfa", suffix="a"):
    return {
        "release_tag": tag,
        "source_commit": "1" * 40,
        "alembic_head": head,
        "backend_image": release.REGISTRY + "backend@sha256:" + suffix * 64,
        "frontend_image": release.REGISTRY + "frontend@sha256:" + "b" * 64,
        "backup_image": release.REGISTRY + "backup@sha256:" + "c" * 64,
    }


class ReleasePolicyTests(TestCase):
    def test_accepts_only_full_digest_manifest_in_expected_registry(self):
        self.assertEqual(release.validate_manifest(manifest()), manifest())
        for change in (
            {"backend_image": "ghcr.io/inai-student-portal/student-portal-backend:latest"},
            {"backup_image": "ghcr.io/attacker/backup@sha256:" + "c" * 64},
            {"frontend_image": release.REGISTRY + "frontend@sha256:" + "d" * 63},
            {"release_tag": "../portal-v1.2.3"},
            {"source_commit": "branch/develop"},
            {"alembic_head": "head; rm -rf /"},
            {"unexpected_field": "secret"},
        ):
            data = dict(manifest(), **change)
            with self.subTest(change=change), self.assertRaises(release.ReleaseError):
                release.validate_manifest(data)

    def test_backup_marker_is_mandatory_and_stale_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            stamp = Path(tmp) / "backup"
            with self.assertRaises(release.ReleaseError):
                release.assert_fresh_backup(stamp)
            stamp.write_text("ok")
            release.assert_fresh_backup(stamp)
            past = time.time() - 29 * 3600
            os.utime(stamp, (past, past))
            with self.assertRaises(release.ReleaseError):
                release.assert_fresh_backup(stamp)

    def test_rollback_fails_closed_when_schema_revision_has_changed(self):
        with self.assertRaisesRegex(release.ReleaseError, "schema revision"):
            release.ensure_compatible("0008_new_schema", manifest(), rollback=True)
        release.ensure_compatible("0007_staff_totp_mfa", manifest(), rollback=True)
        release.ensure_compatible("0008_new_schema", manifest(), rollback=False)

    def test_manifest_and_alert_free_metadata_saved_atomically(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "current.json"
            release.write_manifest(target, manifest())
            self.assertEqual(release.load_manifest(target), manifest())
            self.assertEqual(target.stat().st_mode & 0o777, 0o600)

    def test_forward_schema_change_requires_explicit_operator_approval(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp), Path(tmp) / "state"
            stamp = root / "backup"
            stamp.write_text("ok")
            with patch.object(release, "db_revision", return_value="0006_login_throttle"), \
                 patch.object(release, "run_checked") as commands:
                with self.assertRaisesRegex(release.ReleaseError, "approve-schema-change"):
                    release.deploy(root, root / ".env.production", state, manifest(),
                                   stamp, "https://portal.example.edu", rollback=False)
                commands.assert_not_called()
            self.assertFalse((state / "current.json").exists())

    def test_rollback_never_invokes_migration_or_image_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp), Path(tmp) / "state"
            (root / ".env.production").write_text("PORTAL_DOMAIN=portal.example.edu\n")
            state.mkdir()
            stamp = root / "backup"
            stamp.write_text("ok")
            old = manifest("portal-v1.1.0")
            current = manifest("portal-v1.2.3", suffix="d")
            release.write_manifest(state / "current.json", current)
            release.write_manifest(state / "previous.json", old)
            calls = []

            def fake_command(args, *, env, capture=False):
                calls.append(args)
                if args[-3:] == ["config", "--format", "json"]:
                    return json.dumps({
                        "services": {
                            name: {
                                "image": old["backend_image"] if name == "migrate" else old[name + "_image"]
                            }
                            for name in release.SERVICES
                        }
                    })
                return ""

            with patch.object(release, "run_checked", side_effect=fake_command), \
                 patch.object(release, "db_revision", return_value=old["alembic_head"]), \
                 patch.object(release, "check_https"):
                release.deploy(root, root / ".env.production", state, old, stamp,
                               "https://portal.example.edu", rollback=True)
            self.assertFalse(any("migrate" in call and "run" in call for call in calls))
            up_calls = [call for call in calls if "up" in call]
            self.assertEqual(len(up_calls), 1)
            self.assertIn("--no-deps", up_calls[0])
            self.assertIn("--no-build", up_calls[0])
            self.assertIn("never", up_calls[0])
            self.assertEqual(release.load_manifest(state / "current.json"), old)
            self.assertEqual(release.load_manifest(state / "previous.json"), current)

    def test_recover_last_good_release_after_failed_rollout_without_migration(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp), Path(tmp) / "state"
            state.mkdir()
            stamp = root / "backup"
            stamp.write_text("ok")
            current = manifest("portal-v1.1.0")
            older = manifest("portal-v1.0.0", suffix="e")
            release.write_manifest(state / "current.json", current)
            release.write_manifest(state / "previous.json", older)
            calls = []

            def fake_command(args, *, env, capture=False):
                calls.append(args)
                if args[-3:] == ["config", "--format", "json"]:
                    return json.dumps({"services": {
                        name: {"image": current["backend_image"] if name == "migrate"
                                     else current[name + "_image"]}
                        for name in release.SERVICES
                    }})
                return ""

            with patch.object(release, "run_checked", side_effect=fake_command), \\
                 patch.object(release, "db_revision", return_value=current["alembic_head"]), \\
                 patch.object(release, "check_https"):
                release.deploy(root, root / ".env.production", state, current, stamp,
                               "https://portal.example.edu", rollback=False, recover=True)
            self.assertFalse(any("migrate" in call and "run" in call for call in calls))
            self.assertEqual(release.load_manifest(state / "current.json"), current)
            self.assertEqual(release.load_manifest(state / "previous.json"), older)

    def test_failed_post_deploy_health_cannot_mark_target_successful(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp), Path(tmp) / "state"
            (root / ".env.production").write_text("PORTAL_DOMAIN=portal.example.edu\n")
            stamp = root / "backup"
            stamp.write_text("ok")
            current = manifest("portal-v1.1.0")
            candidate = manifest("portal-v1.2.3", suffix="f")
            release.write_manifest(state / "current.json", current)
            def fake_command(args, *, env, capture=False):
                if args[-3:] == ["config", "--format", "json"]:
                    return json.dumps({
                        "services": {
                            name: {"image": candidate["backend_image"] if name == "migrate"
                                      else candidate[name + "_image"]}
                            for name in release.SERVICES
                        }
                    })
                return ""

            with patch.object(release, "run_checked", side_effect=fake_command), \
                 patch.object(release, "db_revision", return_value=candidate["alembic_head"]), \
                 patch.object(release, "check_https", side_effect=release.ReleaseError("health fail")):
                with self.assertRaises(release.ReleaseError):
                    release.deploy(root, root / ".env.production", state, candidate, stamp,
                                   "https://portal.example.edu", rollback=False)
            self.assertEqual(release.load_manifest(state / "current.json"), current)
            self.assertFalse((state / "previous.json").exists())

    def test_rollbacks_with_different_schema_do_not_ever_pull_or_update_images(self):
        with tempfile.TemporaryDirectory() as tmp:
            root, state = Path(tmp), Path(tmp) / "state"
            stamp = root / "backup"
            stamp.write_text("ok")
            with patch.object(release, "db_revision", return_value="0008_new_schema"), \
                 patch.object(release, "run_checked") as commands:
                with self.assertRaises(release.ReleaseError):
                    release.deploy(root, root / ".env.production", state, manifest(), stamp,
                                   "https://portal.example.edu", rollback=True)
            commands.assert_not_called()


if __name__ == "__main__":
    import unittest
    unittest.main()
