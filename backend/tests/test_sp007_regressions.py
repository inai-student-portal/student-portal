"""Regression tests for SP-007 startup, routes and upload response shape.

Run inside the backend container:
    python -m unittest discover -s tests -p 'test_sp007_*.py'
"""
import unittest

from fastapi.routing import APIRoute
from src.main import app
from src.schemas.upload import UploadResponse


class StartupAndUploadRegressionTests(unittest.TestCase):
    def test_clubs_my_clubs_has_one_get_route(self):
        matches = [
            route for route in app.routes
            if isinstance(route, APIRoute)
            and route.path == "/api/clubs/my-clubs"
            and "GET" in route.methods
        ]
        self.assertEqual(len(matches), 1)

    def test_upload_response_uses_url_field(self):
        response = UploadResponse(
            filename="example.png",
            url="/uploads/clubs/example.png",
            size=123,
            content_type="image/png",
        )
        self.assertEqual(response.model_dump()["url"], "/uploads/clubs/example.png")
        self.assertNotIn("file_url", response.model_dump())


if __name__ == "__main__":
    unittest.main()
