"""Minimal real backend smoke check, so CI doesn't report green with zero tests."""
import unittest

from fastapi.routing import APIRoute

from src.main import app


class AppSmokeTests(unittest.TestCase):
    def test_health_endpoint_is_registered(self):
        routes = [
            route for route in app.routes
            if isinstance(route, APIRoute) and route.path == "/health"
        ]
        self.assertEqual(len(routes), 1)

    def test_auth_login_endpoint_is_registered(self):
        routes = [
            route for route in app.routes
            if isinstance(route, APIRoute)
            and route.path == "/api/auth/login"
            and "POST" in route.methods
        ]
        self.assertEqual(len(routes), 1)


if __name__ == "__main__":
    unittest.main()
