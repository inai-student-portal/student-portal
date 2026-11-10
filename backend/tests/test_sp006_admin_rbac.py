"""SP-006: role checks and route-level permissions regression tests."""
import unittest

from fastapi import HTTPException
from fastapi.routing import APIRoute

from src.models.user import User
from src.routers import documents, partners, programs
from src.utils.dependencies import require_admin


class AdminPermissionsTests(unittest.TestCase):
    def test_student_cannot_access_admin_management(self):
        with self.assertRaises(HTTPException) as error:
            require_admin(current_user=User(role="student", is_active=True))
        self.assertEqual(error.exception.status_code, 403)

    def test_admin_is_allowed(self):
        user = User(role="admin", is_active=True)
        self.assertIs(require_admin(current_user=user), user)

    def test_all_non_public_management_routes_require_admin(self):
        for router in (documents.router, partners.router, programs.router):
            for route in router.routes:
                if not isinstance(route, APIRoute):
                    continue
                requires_admin = any(
                    dependency.call is require_admin
                    for dependency in route.dependant.dependencies
                )
                with self.subTest(path=route.path):
                    if "/public" in route.path:
                        self.assertFalse(requires_admin)
                    else:
                        self.assertTrue(requires_admin)


if __name__ == "__main__":
    unittest.main()
