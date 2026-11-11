"""Regression tests for SP-007 startup, routes and upload response shape.

Run inside the backend container:
    python -m unittest discover -s tests -p 'test_sp007_*.py'
"""
import base64
import asyncio
import io
import tempfile
import unittest
from pathlib import Path
from starlette.datastructures import Headers, UploadFile
from src.routers import upload as upload_router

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


    def test_club_image_upload_returns_serializable_url_and_file(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            original_directory = upload_router.UPLOAD_DIR
            upload_router.UPLOAD_DIR = Path(temp_dir)
            try:
                file = UploadFile(
                    filename="sample.png",
                    file=io.BytesIO(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOskDNiYGBgYmBgYGBgAAAJ0ADMTiF1mAAAAABJRU5ErkJggg==")),
                    headers=Headers({"content-type": "image/png"}),
                )
                result = asyncio.run(
                    upload_router.upload_club_image(
                        file=file, db=None, current_user=None
                    )
                )
                self.assertIsInstance(result, UploadResponse)
                self.assertTrue(result.url.startswith("/uploads/clubs/"))
                saved_file = Path(temp_dir) / "clubs" / result.filename
                self.assertTrue(saved_file.exists())
            finally:
                upload_router.UPLOAD_DIR = original_directory


if __name__ == "__main__":
    unittest.main()
