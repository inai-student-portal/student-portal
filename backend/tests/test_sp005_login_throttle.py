"""SP-005: login guessing protection, generic errors and privacy.

Uses disposable in-memory SQLite. No real accounts or IP addresses stored.
"""
from datetime import datetime, timedelta
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models  # noqa: F401
from src.config.database import Base, get_db
from src.main import app
from src.models.login_attempt import LoginAttempt
from src.models.user import User
from src.utils.auth import get_password_hash


class LoginThrottleTests(TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(email="staff@example.org", hashed_password=get_password_hash("valid-password-long"),
                     full_name="Staff", role="admin", is_active=True),
                User(email="disabled@example.org", hashed_password=get_password_hash("valid-password-long"),
                     full_name="Disabled", role="admin", is_active=False),
            ])

        def get_test_db():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = get_test_db
        self.client = TestClient(app, base_url="http://localhost:8000")
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def attempt(self, email="staff@example.org", password="wrong-password"):
        return self.client.post("/api/auth/login", json={"email": email, "password": password},
                                headers={"Origin": "http://localhost:3000"})

    def test_pair_limit_blocks_sixth_guess_and_valid_password_until_window_expires(self):
        with patch("src.routers.auth.verify_password", return_value=False):
            for _ in range(5):
                self.assertEqual(self.attempt().status_code, 401)

        blocked = self.attempt(password="valid-password-long")
        self.assertEqual(blocked.status_code, 429, blocked.text)
        self.assertEqual(blocked.headers["retry-after"], "900")
        self.assertNotIn("auth_token", self.client.cookies)

        with patch("src.routers.auth.datetime") as clock:
            clock.utcnow.return_value = datetime.utcnow() + timedelta(minutes=16)
            ok = self.attempt(password="valid-password-long")
        self.assertEqual(ok.status_code, 200, ok.text)
        self.assertIsNone(ok.json()["access_token"])
        self.assertIn("auth_token", self.client.cookies)

    def test_unknown_and_disabled_users_use_same_401_without_raw_pii(self):
        self.assertEqual(self.attempt("unknown@example.org").status_code, 401)
        self.assertEqual(self.attempt("disabled@example.org", "valid-password-long").status_code, 401)
        with self.Session() as db:
            rows = db.query(LoginAttempt).all()
            self.assertEqual(len(rows), 2)
            for row in rows:
                self.assertEqual(len(row.client_hash), 64)
                self.assertEqual(len(row.account_hash), 64)
                self.assertNotIn("@", row.account_hash)
                self.assertNotIn("testclient", row.client_hash)

    def test_shared_client_limit_blocks_wrong_guesses_not_valid_staff(self):
        # An attacker cannot spray more guesses across accounts on one IP.
        # A shared university NAT must still allow a legitimate staff login.
        with patch("src.routers.auth.verify_password", return_value=False):
            for i in range(30):
                response = self.attempt(email=f"other{i}@example.org")
                self.assertEqual(response.status_code, 401, response.text)
            blocked = self.attempt(email="another@example.org")
            self.assertEqual(blocked.status_code, 429, blocked.text)
            self.assertEqual(blocked.headers["retry-after"], "900")
            self.assertNotIn("auth_token", self.client.cookies)

        allowed = self.attempt(email="staff@example.org", password="valid-password-long")
        self.assertEqual(allowed.status_code, 200, allowed.text)
        self.assertIsNone(allowed.json()["access_token"])
        self.assertIn("auth_token", self.client.cookies)


if __name__ == "__main__":
    import unittest
    unittest.main()
