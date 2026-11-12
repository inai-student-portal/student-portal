"""Verify structured request log contains no query/credentials/PII."""
import json
import re
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

from src.main import app, request_logger


class RequestLogTests(unittest.TestCase):
    def test_request_id_echo_and_redaction(self):
        with TestClient(app) as client:
            with patch.object(request_logger, "info") as log:
                response = client.get(
                    "/health?student_email=private-student@example.edu&token=secret",
                    headers={"X-Request-ID": "check-1234"},
                )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["X-Request-ID"], "check-1234")
        data = json.loads(log.call_args.args[0])
        self.assertEqual(data["request_id"], "check-1234")
        self.assertEqual(data["route"], "/health")
        self.assertEqual(data["status"], 200)
        self.assertIn("duration_ms", data)
        self.assertNotIn("private-student", str(data))
        self.assertNotIn("secret", str(data))
        self.assertNotIn("email", str(data))
        self.assertNotIn("client_ip", data)

    def test_invalid_client_request_id_is_replaced(self):
        with TestClient(app) as client:
            with patch.object(request_logger, "info") as log:
                response = client.get("/health", headers={"X-Request-ID": "x" * 100})
        self.assertEqual(response.status_code, 200)
        generated = response.headers["X-Request-ID"]
        self.assertRegex(generated, r"^[a-f0-9]{32}$")
        self.assertEqual(json.loads(log.call_args.args[0])["request_id"], generated)

    def test_unknown_route_never_logs_untrusted_path_or_query(self):
        with TestClient(app) as client:
            with patch.object(request_logger, "info") as log:
                response = client.get("/unknown/student-12345?secret=private")
        self.assertEqual(response.status_code, 404)
        data = json.loads(log.call_args.args[0])
        self.assertEqual(data["route"], "unmatched")
        self.assertEqual(data["status"], 404)
        self.assertNotIn("student-12345", str(data))
        self.assertNotIn("private", str(data))


if __name__ == "__main__":
    unittest.main()
