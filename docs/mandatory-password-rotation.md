# Mandatory rotation after administrator-provisioned account creation and recovery

When an INAI operator provisions a new account or resets a password, the backend sets `users.must_change_password=true`, revokes existing JWT sessions, and leaves staff MFA in place.

## Enforcement

- A newly created or recovered user can log in with the temporary password (and MFA if enrolled).
- `GET /api/auth/me` returns `must_change_password=true`; the frontend immediately routes them to `/change-password`.
- All other authenticated APIs are blocked with HTTP 403 except `/api/auth/me`, `/api/auth/change-password`, and `/api/auth/logout`. The browser cannot bypass this by visiting private routes directly.
- The new password must differ from the temporary password, contain at least 12 characters and fit within bcrypt's 72-byte UTF-8 limit.
- Successful change clears the flag and revokes temporary sessions. The user signs in again.

## Database and tests

- PostgreSQL Alembic migration `0008_force_password_rotation` adds a non-nullable boolean default false. Existing accounts are not forced to rotate merely by deploying the migration.
- Legacy SQLite compatibility upgrades apply only to approved additive schema columns and preserve a verified snapshot.
- Integration tests cover create/reset -> login -> private API denial -> password change, old-token revocation, admin route denial, bcrypt UTF-8 limits, and migration compatibility.

## Operational conditions

Identity must still be verified out of band according to university policy. A temporary password must be delivered privately using an approved channel. Password reset never disables an enrolled MFA device. Lost MFA device recovery is a separate institutional process. Production rollout requires a completed staging migration and UAT.
