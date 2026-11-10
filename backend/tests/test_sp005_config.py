"""SP-005: SECRET_KEY must be configured before the application starts."""
import os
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

    def test_configured_secret_allows_import(self):
        result = self.import_auth_with_secret("x" * 48)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
