"""Browser-cookie authentication, global logout revocation and CSRF checks."""
import unittest
from datetime import datetime

from src.models.login_attempt import LoginAttempt
from src.utils.login_throttle import fingerprint, MAX_CLIENT_FAILURES, enforce_login_limit, remember_failure
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.utils.auth import get_password_hash


class AuthSessionTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add(User(
                id=101, email="auth@example.org",
                full_name="Test User", role="student", is_active=True,
                hashed_password=get_password_hash("strong-example-password"),
                auth_version=0,
            ))
        def db_provider():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = db_provider
        self.client = TestClient(app, base_url="http://localhost:8000")
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)
        self.origin = {"Origin": "http://localhost:3000"}

    def login(self):
        response = self.client.post("/api/auth/login", headers=self.origin,
                                    json={"email": "auth@example.org",
                                          "password": "strong-example-password"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("HttpOnly", response.headers.get("set-cookie", ""))
        self.assertIn("SameSite=lax", response.headers.get("set-cookie", ""))
        self.assertIsNone(response.json()["access_token"])
        token = self.client.cookies.get("auth_token")
        self.assertTrue(token)
        return token

    def test_sign_in_checks_the_requested_audience_before_issuing_a_session(self):
        password = "strong-example-password"
        with self.Session.begin() as db:
            for role in ("teacher", "news_editor"):
                db.add(User(email=f"{role}@example.org", role=role, full_name=role,
                            is_active=True, hashed_password=get_password_hash(password)))
        for email, audience in [
            ("auth@example.org", "staff"),
            ("news_editor@example.org", "student"),
            ("teacher@example.org", "student"),
            ("teacher@example.org", "staff"),
            ("teacher@example.org", None),
        ]:
            response = self.client.post("/api/auth/login", headers=self.origin, json={
                "email": email, "password": password, "audience": audience,
            })
            self.assertEqual(response.status_code, 401, response.text)
            self.assertNotIn("set-cookie", response.headers)
        for email, audience in [("auth@example.org", "student"), ("news_editor@example.org", "staff")]:
            response = self.client.post("/api/auth/login", headers=self.origin, json={
                "email": email, "password": password, "audience": audience,
            })
            self.assertEqual(response.status_code, 200, response.text)
            self.assertIn("HttpOnly", response.headers.get("set-cookie", ""))

    def test_login_cookie_logout_revokes_token(self):
        token = self.login()
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout", headers=self.origin).status_code, 200)
        self.assertNotIn("auth_token", self.client.cookies)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code,
            401,
        )

    def test_password_change_invalidates_previous_token(self):
        token = self.login()
        changed = self.client.post("/api/auth/change-password", headers=self.origin, json={
            "old_password": "strong-example-password",
            "new_password": "much-stronger-example-password",
        })
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(self.client.get("/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        }).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/login", headers=self.origin, json={
            "email": "auth@example.org",
            "password": "much-stronger-example-password",
        }).status_code, 200)

    def test_temporary_password_restricts_all_private_operations_until_rotation(self):
        with self.Session.begin() as db:
            db.get(User, 101).must_change_password = True
        token = self.login()
        me = self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200, me.text)
        self.assertTrue(me.json()["must_change_password"])

        blocked = self.client.get("/api/students/profile")
        self.assertEqual(blocked.status_code, 403, blocked.text)
        self.assertIn("Password update required", blocked.text)
        unchanged = self.client.post("/api/auth/change-password", headers=self.origin, json={
            "old_password": "strong-example-password",
            "new_password": "strong-example-password",
        })
        self.assertEqual(unchanged.status_code, 400, unchanged.text)
        with self.Session() as db:
            self.assertTrue(db.get(User, 101).must_change_password)

        changed = self.client.post("/api/auth/change-password", headers=self.origin, json={
            "old_password": "strong-example-password",
            "new_password": "new-example-password-for-safety",
        })
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertEqual(self.client.get("/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        }).status_code, 401)
        with self.Session() as db:
            self.assertFalse(db.get(User, 101).must_change_password)
        signed_in = self.client.post("/api/auth/login", headers=self.origin, json={
            "email": "auth@example.org",
            "password": "new-example-password-for-safety",
        })
        self.assertEqual(signed_in.status_code, 200, signed_in.text)
        self.assertFalse(self.client.get("/api/auth/me").json()["must_change_password"])
        self.assertEqual(self.client.get("/api/students/profile").status_code, 200)

    def test_operator_reset_triggers_required_rotation_and_revokes_tokens(self):
        from src.utils.auth import create_access_token
        with self.Session.begin() as db:
            db.add(User(
                id=102, email="support@example.org", full_name="Support Admin",
                role="admin", is_active=True, auth_version=0,
                hashed_password=get_password_hash("support-current-secret-2026"),
            ))
        prior = create_access_token({"sub": "auth@example.org", "ver": 0})
        actor = create_access_token({"sub": "support@example.org", "ver": 0})
        reset = self.client.post("/api/admin/users/101/reset-password", headers={
            "Authorization": f"Bearer {actor}"
        }, json={
            "operator_password": "support-current-secret-2026",
            "new_password": "temporary-recovery-secret-2026",
        })
        self.assertEqual(reset.status_code, 200, reset.text)
        with self.Session() as db:
            recovered = db.get(User, 101)
            self.assertTrue(recovered.must_change_password)
            self.assertEqual(recovered.auth_version, 1)
        self.assertEqual(self.client.get("/api/auth/me", headers={
            "Authorization": f"Bearer {prior}"
        }).status_code, 401)
        logged_in = self.client.post("/api/auth/login", headers=self.origin, json={
            "email": "auth@example.org", "password": "temporary-recovery-secret-2026",
        })
        self.assertEqual(logged_in.status_code, 200, logged_in.text)
        self.assertTrue(self.client.get("/api/auth/me").json()["must_change_password"])
        self.assertEqual(self.client.get("/api/students/profile").status_code, 403)
        rotated = self.client.post("/api/auth/change-password", headers=self.origin, json={
            "old_password": "temporary-recovery-secret-2026",
            "new_password": "user-chosen-stronger-secret-2026",
        })
        self.assertEqual(rotated.status_code, 200, rotated.text)
        with self.Session() as db:
            self.assertFalse(db.get(User, 101).must_change_password)

    def test_temporary_password_cannot_access_admin_routes(self):
        with self.Session.begin() as db:
            user = db.get(User, 101)
            user.role = "admin"
            user.must_change_password = True
        self.login()
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout", headers=self.origin).status_code, 200)


    def test_newly_provisioned_user_must_rotate_operator_issued_password(self):
        from src.utils.auth import create_access_token
        with self.Session.begin() as db:
            db.add(User(
                id=102, email="provisioner@example.org",
                full_name="Provisioning Admin", role="admin", is_active=True,
                hashed_password=get_password_hash("admin-issued-secret-2026"),
                auth_version=0,
            ))
        token = create_access_token({"sub": "provisioner@example.org", "ver": 0})
        created = self.client.post("/api/admin/users",
            headers={"Authorization": f"Bearer {token}"},
            json={"email": "new-student@example.org", "password": "temporary-unique-2026",
                  "full_name": "New Student", "role": "student"})
        self.assertEqual(created.status_code, 200, created.text)
        self.assertNotIn("password", created.json())
        with self.Session() as db:
            new_student = db.query(User).filter_by(email="new-student@example.org").one()
            self.assertTrue(new_student.must_change_password)

        logged_in = self.client.post("/api/auth/login", headers=self.origin, json={
            "email": "new-student@example.org", "password": "temporary-unique-2026",
        })
        self.assertEqual(logged_in.status_code, 200, logged_in.text)
        self.assertTrue(self.client.get("/api/auth/me").json()["must_change_password"])
        self.assertEqual(self.client.get("/api/students/profile").status_code, 403)
        self.assertEqual(self.client.post("/api/auth/change-password", headers=self.origin,
            json={"old_password": "temporary-unique-2026",
                  "new_password": "personal-unique-2026-secret"}).status_code, 200)
        with self.Session() as db:
            self.assertFalse(db.query(User).filter_by(email="new-student@example.org").one().must_change_password)
        self.assertEqual(self.client.post("/api/auth/login", headers=self.origin, json={
            "email": "new-student@example.org", "password": "personal-unique-2026-secret",
        }).status_code, 200)
        self.assertEqual(self.client.get("/api/students/profile").status_code, 200)

    def test_cross_site_unsafe_cookie_request_is_blocked(self):
        self.login()
        response = self.client.post("/api/auth/logout", headers={"Origin": "https://untrusted.example"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)

    def test_shared_nated_ip_cannot_block_correct_password_for_other_account(self):
        now = datetime.utcnow()
        client = fingerprint("client", "testclient")
        with self.Session.begin() as db:
            db.add_all([
                LoginAttempt(
                    client_hash=client,
                    account_hash=fingerprint("account", f"other{i}@example.invalid"),
                    created_at=now,
                ) for i in range(MAX_CLIENT_FAILURES)
            ])
        # Previously the global pre-password check blocked this correct login.
        token = self.login()
        self.assertIsNotNone(token)
        with self.Session() as db:
            self.assertEqual(
                db.query(LoginAttempt).filter(LoginAttempt.client_hash == client).count(),
                MAX_CLIENT_FAILURES,
            )
            from fastapi import HTTPException
            with self.assertRaises(HTTPException) as caught:
                remember_failure(db, client, fingerprint("account", "next@example.invalid"), now)
            self.assertEqual(caught.exception.status_code, 429)

    def test_pair_limit_still_blocks_repeated_password_guessing(self):
        now = datetime.utcnow()
        client = fingerprint("client", "testclient")
        account = fingerprint("account", "auth@example.org")
        with self.Session.begin() as db:
            db.add_all([
                LoginAttempt(client_hash=client, account_hash=account, created_at=now)
                for _ in range(5)
            ])
        with self.Session() as db:
            from fastapi import HTTPException
            with self.assertRaises(HTTPException) as caught:
                enforce_login_limit(db, client, account, now)
            self.assertEqual(caught.exception.status_code, 429)

    def test_superadmin_cannot_update_account_role_or_status_to_null(self):
        from src.utils.auth import create_access_token
        with self.Session.begin() as db:
            db.get(User, 101).role = "superadmin"
        token = create_access_token({"sub": "auth@example.org", "ver": 0})
        headers = {"Authorization": f"Bearer {token}"}
        for payload in ({"role": None}, {"is_active": None}, {"full_name": None}, {"email": None}):
            with self.subTest(payload=payload):
                response = self.client.put("/api/admin/users/101", headers=headers, json=payload)
                self.assertEqual(response.status_code, 422, response.text)
        with self.Session() as db:
            actor = db.get(User, 101)
            self.assertEqual(actor.role, "superadmin")
            self.assertTrue(actor.is_active)


if __name__ == "__main__":
    unittest.main()
