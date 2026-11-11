"""Browser-cookie authentication, global logout revocation and CSRF checks."""
import unittest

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
                id=101, email="auth@example.invalid",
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
                                    json={"email": "auth@example.invalid",
                                          "password": "strong-example-password"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("HttpOnly", response.headers.get("set-cookie", ""))
        self.assertIn("SameSite=lax", response.headers.get("set-cookie", ""))
        self.assertIsNone(response.json()["access_token"])
        token = self.client.cookies.get("auth_token")
        self.assertTrue(token)
        return token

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
            "email": "auth@example.invalid",
            "password": "much-stronger-example-password",
        }).status_code, 200)

    def test_cross_site_unsafe_cookie_request_is_blocked(self):
        self.login()
        response = self.client.post("/api/auth/logout", headers={"Origin": "https://untrusted.example"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 200)


if __name__ == "__main__":
    unittest.main()
