"""Operator-assisted account recovery: authorization, MFA retention and revocation."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models  # noqa: F401
from src.config.database import Base, get_db
from src.main import app
from src.models.audit_log import AuditLog
from src.models.user import User
from src.utils.auth import create_access_token, get_password_hash, verify_password

ACTOR_PASSWORD = "verified-admin-current-password"
OLD_PASSWORD = "previous-student-password-2026"
NEW_PASSWORD = "new-unique-student-password-2026"


class OperatorRecoveryTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=201, email="student-recover@example.org",
                     full_name="Student", role="student", is_active=True,
                     hashed_password=get_password_hash(OLD_PASSWORD), auth_version=0),
                User(id=202, email="operator@example.org",
                     full_name="Operator", role="admin", is_active=True,
                     hashed_password=get_password_hash(ACTOR_PASSWORD), auth_version=0),
                User(id=203, email="super-operator@example.org",
                     full_name="Super", role="superadmin", is_active=True,
                     hashed_password=get_password_hash(ACTOR_PASSWORD), auth_version=0),
                User(id=204, email="editor-recover@example.org",
                     full_name="MFA Editor", role="news_editor", is_active=True,
                     hashed_password=get_password_hash(OLD_PASSWORD),
                     auth_version=0, mfa_enabled=True,
                     mfa_secret_encrypted="encrypted-seed-stays-unchanged",
                     mfa_recovery_hashes=["hashed-recovery-stays-unchanged"]),
                User(id=205, email="inactive-recover@example.org",
                     full_name="Inactive", role="student", is_active=False,
                     hashed_password=get_password_hash(OLD_PASSWORD), auth_version=0),
            ])

        def db_provider():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = db_provider
        self.client = TestClient(app, base_url="http://localhost:8000")
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def bearer(self, user_id):
        with self.Session() as db:
            user = db.get(User, user_id)
            token = create_access_token({"sub": user.email, "ver": user.auth_version})
        return {"Authorization": "Bearer " + token}

    def reset(self, target_id=201, actor_id=202, operator_password=ACTOR_PASSWORD,
              new_password=NEW_PASSWORD):
        return self.client.post(
            f"/api/admin/users/{target_id}/reset-password",
            headers=self.bearer(actor_id),
            json={"operator_password": operator_password, "new_password": new_password},
        )

    def test_resets_student_revokes_existing_tokens_and_audits_without_leak(self):
        prior = self.bearer(201)
        self.assertEqual(self.client.get("/api/auth/me", headers=prior).status_code, 200)
        response = self.reset()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.headers.get("cache-control"), "no-store")
        self.assertNotIn(NEW_PASSWORD, response.text)
        self.assertEqual(self.client.get("/api/auth/me", headers=prior).status_code, 401)
        with self.Session() as db:
            student = db.get(User, 201)
            self.assertEqual(student.auth_version, 1)
            self.assertTrue(verify_password(NEW_PASSWORD, student.hashed_password))
            self.assertFalse(verify_password(OLD_PASSWORD, student.hashed_password))
            entries = db.query(AuditLog).all()
            self.assertEqual(len(entries), 1)
            self.assertEqual(entries[0].actor_id, 202)
            self.assertEqual(entries[0].action, "password_reset_by_operator")
            self.assertEqual(entries[0].entity_id, 201)
        self.assertEqual(self.client.post("/api/auth/login",
            json={"email": "student-recover@example.org", "password": OLD_PASSWORD}).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/login",
            json={"email": "student-recover@example.org", "password": NEW_PASSWORD}).status_code, 200)

    def test_requires_current_operator_password_and_rejects_weak_reset_passwords(self):
        self.assertEqual(self.reset(operator_password="wrong-operator-password").status_code, 403)
        self.assertEqual(self.reset(new_password="short").status_code, 422)
        self.assertEqual(self.reset(new_password="ä" * 40).status_code, 422)  # 80 UTF-8 bytes
        self.assertEqual(self.reset(new_password=OLD_PASSWORD).status_code, 400)
        with self.Session() as db:
            student = db.get(User, 201)
            self.assertEqual(student.auth_version, 0)
            self.assertTrue(verify_password(OLD_PASSWORD, student.hashed_password))
            self.assertEqual(db.query(AuditLog).count(), 0)

    def test_admin_reactivation_does_not_revive_old_session_tokens(self):
        original_student = self.bearer(201)
        admin = self.bearer(202)
        self.assertEqual(self.client.get("/api/auth/me", headers=original_student).status_code, 200)

        deactivated = self.client.delete("/api/admin/users/201", headers=admin)
        self.assertEqual(deactivated.status_code, 200, deactivated.text)
        self.assertEqual(self.client.get("/api/auth/me", headers=original_student).status_code, 401)

        restored = self.client.put("/api/admin/users/201", headers=admin,
                                   json={"is_active": True})
        self.assertEqual(restored.status_code, 200, restored.text)
        self.assertTrue(restored.json()["is_active"])
        # Session revocation survives restoration. A brand-new login is required.
        self.assertEqual(self.client.get("/api/auth/me", headers=original_student).status_code, 401)
        with self.Session() as db:
            student = db.get(User, 201)
            self.assertEqual(student.auth_version, 2)
            actions = [entry.action for entry in db.query(AuditLog).all()]
            self.assertIn("user_deactivated", actions)
            self.assertIn("user_updated", actions)

        student = self.bearer(201)
        self.assertEqual(self.client.put("/api/admin/users/201",
            headers=student, json={"is_active": False}).status_code, 403)
        # A normal admin cannot reactivate or modify a privileged account.
        forbidden = self.client.put("/api/admin/users/204",
            headers=admin, json={"is_active": True})
        self.assertEqual(forbidden.status_code, 403)

    def test_role_ownership_active_account_and_mfa_are_enforced(self):
        self.assertEqual(self.client.post("/api/admin/users/201/reset-password",
            json={"operator_password": ACTOR_PASSWORD, "new_password": NEW_PASSWORD}).status_code, 401)
        self.assertEqual(self.reset(actor_id=201, operator_password=OLD_PASSWORD).status_code, 403)
        self.assertEqual(self.reset(target_id=202).status_code, 403)  # self
        self.assertEqual(self.reset(target_id=204).status_code, 403)  # privileged editor
        self.assertEqual(self.reset(target_id=205).status_code, 409)  # inactive
        self.assertEqual(self.reset(target_id=999).status_code, 404)

        super_reset = self.reset(target_id=204, actor_id=203)
        self.assertEqual(super_reset.status_code, 200, super_reset.text)
        with self.Session() as db:
            editor = db.get(User, 204)
            self.assertTrue(editor.mfa_enabled)
            self.assertEqual(editor.mfa_secret_encrypted, "encrypted-seed-stays-unchanged")
            self.assertEqual(editor.mfa_recovery_hashes, ["hashed-recovery-stays-unchanged"])
            self.assertEqual(editor.auth_version, 1)
            self.assertTrue(verify_password(NEW_PASSWORD, editor.hashed_password))
        # The new password alone still cannot bypass the editor's MFA.
        login = self.client.post("/api/auth/login", json={
            "email": "editor-recover@example.org", "password": NEW_PASSWORD,
        })
        self.assertEqual(login.status_code, 401)
        self.assertIn("Two-factor code required", login.text)


if __name__ == "__main__":
    unittest.main()
