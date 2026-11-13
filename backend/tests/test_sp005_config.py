"""SP-005: SECRET_KEY must be configured before the application starts."""
import os
from pathlib import Path
import subprocess
import sys
import unittest


class SecretKeyConfigurationTests(unittest.TestCase):
    def import_auth_with_secret(self, value):
        env = os.environ.copy()
        env["SECRET_KEY"] = value
        return subprocess.run(
            [sys.executable, "-c", "import src.utils.auth"],
            env=env,
            capture_output=True,
            text=True,
        )

    def test_missing_secret_fails_closed(self):
        result = self.import_auth_with_secret("")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SECRET_KEY", result.stderr)

    def test_template_secret_fails_closed(self):
        result = self.import_auth_with_secret(
            "your-secret-key-change-this-in-production"
        )
        self.assertNotEqual(result.returncode, 0)

    def test_short_secret_fails_closed(self):
        result = self.import_auth_with_secret("too-short")
        self.assertNotEqual(result.returncode, 0)

    def test_compose_does_not_auto_create_admin(self):
        compose_file = Path(__file__).parents[2] / "docker-compose.yml"
        if not compose_file.exists():
            compose_file = Path(__file__).parents[1] / "docker-compose.yml"
        compose = compose_file.read_text()
        self.assertNotIn("create_admin_user.py", compose)
    def test_bootstrap_does_not_embed_default_admin_password(self):
        script = (Path(__file__).parents[1] / "create_admin_user.py").read_text()
        self.assertNotIn("admin123", script)
        self.assertIn("getpass(", script)

    def test_configured_secret_allows_import(self):
        result = self.import_auth_with_secret("x" * 48)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
