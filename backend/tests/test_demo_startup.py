"""Isolated demo bootstrap key tests. No real demo database is accessed."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts import run_demo


class DemoBootstrapTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        key_patch = patch.object(run_demo, "KEY_FILE", self.root / ".demo-keys.json")
        db_patch = patch.object(run_demo, "DATABASE_PATH", self.root / "portal.db")
        key_patch.start()
        db_patch.start()
        self.addCleanup(key_patch.stop)
        self.addCleanup(db_patch.stop)

    def test_keys_persist_across_restart_and_are_private(self):
        with patch.dict(os.environ, {}, clear=False):
            run_demo.load_or_create_keys()
            first = (os.environ["SECRET_KEY"], os.environ["MFA_ENCRYPTION_KEY"])
            self.assertEqual(run_demo.KEY_FILE.stat().st_mode & 0o777, 0o600)
            self.assertEqual(len(json.loads(run_demo.KEY_FILE.read_text())), 2)
            run_demo.DATABASE_PATH.touch()
            run_demo.load_or_create_keys()
            second = (os.environ["SECRET_KEY"], os.environ["MFA_ENCRYPTION_KEY"])
            self.assertEqual(first, second)

    def test_missing_keys_never_invalidate_an_existing_database(self):
        run_demo.DATABASE_PATH.touch()
        with self.assertRaisesRegex(SystemExit, "signing keys are missing"):
            run_demo.load_or_create_keys()
        self.assertFalse(run_demo.KEY_FILE.exists())

    def test_incomplete_key_file_refuses_to_start(self):
        run_demo.KEY_FILE.write_text('{"SECRET_KEY":"short"}')
        with self.assertRaisesRegex(SystemExit, "Incomplete demo keys"):
            run_demo.load_or_create_keys()


if __name__ == "__main__":
    unittest.main()
