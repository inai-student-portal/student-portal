"""Regression tests for the shared admin role guard and protected routes."""

import pytest
from fastapi import HTTPException
from fastapi.routing import APIRoute

from src.models.user import User
from src.routers import documents, partners, programs
from src.utils.dependencies import require_admin


@pytest.mark.parametrize("role", ["student", "teacher", "news_moderator", ""])
def test_admin_guard_denies_non_admin_roles(role):
    user = User(role=role, is_active=True)
    with pytest.raises(HTTPException) as error:
        require_admin(current_user=user)
    assert error.value.status_code == 403


def test_admin_guard_accepts_admin():
    user = User(role="admin", is_active=True)
    assert require_admin(current_user=user) is user


@pytest.mark.parametrize("router", [documents.router, partners.router, programs.router])
def test_all_nonpublic_management_routes_require_admin(router):
    routes = [route for route in router.routes if isinstance(route, APIRoute)]
    assert routes, "Expected registered management endpoints"
    for route in routes:
        is_public = "/public" in route.path
        dependencies = [dep.call for dep in route.dependant.dependencies]
        if is_public:
            assert require_admin not in dependencies, f"{route.path} should remain public"
        else:
            assert require_admin in dependencies, f"Missing admin guard for {route.path}"
