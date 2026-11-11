"""MFA enrollment, recovery, replay prevention and staff-only access.

Runs against disposable in-memory SQLite; encryption key is test-only.
"""
import os
import time
from datetime import datetime, timedelta
import unittest
from unittest.mock import patch

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
import pyotp
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

import src.models  # noqa: F401
from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.audit_log import AuditLog
from src.utils.auth import get_password_hash


class StaffMFATests(unittest.TestCase):
    def setUp(self):
        self.key_patch = patch.dict(os.environ, {"MFA_ENCRYPTION_KEY": Fernet.generate_key().decode()})
        self.key_patch.start()
        self.addCleanup(self.key_patch.stop)
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=7, email="mfa-admin@example.org", full_name="MFA Admin",
                     hashed_password=get_password_hash("test-mfa-staff-password"),
                     role="admin", is_active=True),
                User(id=8, email="mfa-student@example.org", full_name="MFA Student",
                     hashed_password=get_password_hash("test-mfa-student-password"),
                     role="student", is_active=True),
            ])

        def get_test_db():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = get_test_db
        self.client = TestClient(app, base_url="http://localhost:8000")
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)
        self.origin = {"Origin": "http://localhost:3000"}

    def login(self, email="mfa-admin@example.org", password="test-mfa-staff-password", **factors):
        return self.client.post("/api/auth/login", headers=self.origin,
                                json={"email": email, "password": password, **factors})

    def post(self, path, data):
        return self.client.post("/api/auth/mfa/" + path, headers=self.origin, json=data)

    def setup(self):
        self.assertEqual(self.login().status_code, 200)
        response = self.post("setup", {"password": "test-mfa-staff-password"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("no-store", response.headers.get("cache-control", ""))
        secret = response.json()["secret"]
        self.assertIn("otpauth://totp/", response.json()["otpauth_uri"])
        self.assertEqual(response.json()["expires_in_seconds"], 600)
        with self.Session() as db:
            admin = db.get(User, 7)
            self.assertNotIn(secret, admin.mfa_pending_secret_encrypted)
            self.assertFalse(admin.mfa_enabled)
        return secret

    def confirm(self, secret):
        # Freeze server time so this test cannot cross a 30s boundary.
        self.confirmed_at = (int(time.time() // 30) * 30) + 5
        code = pyotp.TOTP(secret).at(self.confirmed_at)
        with patch("src.utils.mfa.time.time", return_value=self.confirmed_at):
            response = self.post("confirm", {"code": code})
        self.assertEqual(response.status_code, 200, response.text)
        recovery = response.json()["recovery_codes"]
        self.assertEqual(len(recovery), 8)
        self.assertNotIn("auth_token", self.client.cookies)
        with self.Session() as db:
            admin = db.get(User, 7)
            self.assertTrue(admin.mfa_enabled)
            self.assertIsNone(admin.mfa_pending_secret_encrypted)
            self.assertEqual(len(admin.mfa_recovery_hashes), 8)
            for code in recovery:
                self.assertNotIn(code, str(admin.mfa_recovery_hashes))
        return recovery

    def test_totp_enrollment_replay_block_and_recovery_once(self):
        secret = self.setup()
        recovery = self.confirm(secret)

        missing = self.login()
        self.assertEqual(missing.status_code, 401, missing.text)
        self.assertEqual(missing.json()["detail"], "Two-factor code required")
        self.assertNotIn("auth_token", self.client.cookies)

        # Reusing the confirmation code in the same 30s time step is denied.
        with patch("src.utils.mfa.time.time", return_value=self.confirmed_at):
            repeated = self.login(otp_code=pyotp.TOTP(secret).at(self.confirmed_at))
        self.assertEqual(repeated.status_code, 401, repeated.text)

        next_step = self.confirmed_at + 30
        otp = pyotp.TOTP(secret).at(next_step)
        with patch("src.utils.mfa.time.time", return_value=next_step):
            logged_in = self.login(otp_code=otp)
        self.assertEqual(logged_in.status_code, 200, logged_in.text)
        self.assertIn("auth_token", self.client.cookies)

        self.assertEqual(self.client.get("/api/auth/mfa/status").json()["recovery_codes_remaining"], 8)
        # TOTP is one-use even within its 30s window.
        with patch("src.utils.mfa.time.time", return_value=next_step):
            self.assertEqual(self.login(otp_code=otp).status_code, 401)

        recovered = self.login(recovery_code=recovery[0])
        self.assertEqual(recovered.status_code, 200, recovered.text)
        self.assertEqual(self.client.get("/api/auth/mfa/status").json()["recovery_codes_remaining"], 7)
        self.assertEqual(self.login(recovery_code=recovery[0]).status_code, 401)
        # Turn off 2FA using a second recovery code + password.
        disabled = self.post("disable", {
            "password": "test-mfa-staff-password",
            "recovery_code": recovery[1],
        })
        self.assertEqual(disabled.status_code, 200, disabled.text)
        self.assertNotIn("auth_token", self.client.cookies)
        self.assertEqual(self.login().status_code, 200)
        self.assertFalse(self.client.get("/api/auth/mfa/status").json()["enabled"])
        with self.Session() as db:
            actions = [event.action for event in db.query(AuditLog).all()]
            self.assertIn("mfa_enabled", actions)
            self.assertIn("mfa_disabled", actions)

    def test_expired_pending_setup_cannot_enable_mfa(self):
        secret = self.setup()
        with self.Session.begin() as db:
            user = db.get(User, 7)
            user.mfa_pending_created_at = datetime.utcnow() - timedelta(minutes=11)
        expired = self.post("confirm", {"code": pyotp.TOTP(secret).now()})
        self.assertEqual(expired.status_code, 410, expired.text)
        with self.Session() as db:
            user = db.get(User, 7)
            self.assertFalse(user.mfa_enabled)
            self.assertIsNone(user.mfa_pending_secret_encrypted)

    def test_student_cannot_enroll_and_wrong_password_is_rejected(self):
        self.assertEqual(self.post("setup", {"password": "anything"}).status_code, 401)
        self.assertEqual(self.login(
            email="mfa-student@example.org", password="test-mfa-student-password"
        ).status_code, 200)
        self.assertEqual(self.post("setup", {"password": "test-mfa-student-password"}).status_code, 403)

        self.client.cookies.clear()
        self.assertEqual(self.login().status_code, 200)
        self.assertEqual(self.post("setup", {"password": "wrong"}).status_code, 403)

    def test_missing_encryption_key_fails_closed_without_enabling(self):
        self.assertEqual(self.login().status_code, 200)
        with patch.dict(os.environ, {"MFA_ENCRYPTION_KEY": ""}):
            unavailable = self.post("setup", {"password": "test-mfa-staff-password"})
        self.assertEqual(unavailable.status_code, 503, unavailable.text)
        with self.Session() as db:
            self.assertFalse(db.get(User, 7).mfa_enabled)


if __name__ == "__main__":
    unittest.main()
