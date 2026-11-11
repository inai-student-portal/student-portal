# Student Portal — staff two-factor authentication rollout (SP-005)

**Scope:** Staff roles `admin`, `superadmin`, `news_editor`,
`events_editor`, and `resume_moderator`. Student self-service accounts are
unchanged. MFA remains **per-account opt-in until the institute approves
mandatory enforcement**, to avoid locking out existing administrators during
rollout. This document is not institutional UAT approval.

## Server prerequisites

1. Apply **Alembic revision `0007_staff_totp_mfa`** (after
   `0006_login_throttle`) against a **staging PostgreSQL database** first.
   Do not run destructive migrations against real users.
2. Generate a stable, random **Fernet key** locally:
   `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`
3. Store it as `MFA_ENCRYPTION_KEY` **in the backend secrets manager**,
   never the repository, logs, ticket or frontend/public environment. Every
   backend replica must receive the **same** key.
4. Back up this key separately and securely. Losing/rotating it without
   re-enrolling staff makes existing encrypted TOTP seeds unusable. Rotating
   `SECRET_KEY` also invalidates any outstanding recovery codes.
5. Ensure trusted HTTPS and `COOKIE_SECURE=true`, correct `CORS_ORIGINS`,
   reasonable clock synchronisation (NTP), and functioning backend/Next
   internal networking (`INTERNAL_API_URL`, e.g. `http://backend:8000`
   inside Compose). Browser and Next must receive the intended host-scoped
   session cookie.
6. The login rate limiter stores only HMAC digests. Reverse proxies must
   configure trusted client-IP handling for Uvicorn: trust **only** the real
   proxy addresses, never untrusted `X-Forwarded-For` supplied by a caller.
   Otherwise all students may be seen as the same proxy IP and share limits.

## Enrolment and recovery

1. Sign in as an existing staff user. Open **Безопасность аккаунта**
   (`/admin/security`).
2. Enter the **current password** to start setup, then add the displayed
   secret manually to a TOTP app (2FAS, Aegis, Google Authenticator, etc.).
   The pending enrolment expires after 10 minutes.
3. Confirm a fresh 6-digit TOTP. The backend encrypts the seed at rest,
   enables MFA and **revokes all existing sessions**. The user must sign in
   again with password + TOTP, or one unused recovery code.
4. Securely store the **eight recovery codes** offline/in a password manager.
   They are shown only once and held in the database only as keyed hashes.
   Each code can be used **once**.
5. The staff user may disable MFA only after providing their password and
   a working TOTP or remaining recovery code; sessions are then revoked.
6. If both authenticator and recovery codes are lost, institute operators
   must use an approved, audited identity-verification and manual recovery
   procedure. No public or unverified MFA-bypass endpoint is provided.

## Validation and release gates

- Confirm `GET /api/auth/me`, role-gated Next.js routes, and all admin
  endpoints deny revoked/unverified sessions.
- Check wrong, absent, expired, and replayed OTPs; one-time recovery-code
  consumption; staff-only setup; CSRF, throttling, and clean logout.
- Run a staging enrolment with institutional test accounts; verify actual
  auth-app compatibility on synchronized devices and document recovery.
- Record approved MFA policy: whether to require enrollment for **every**
  staff account, deadline and owner, staffed recovery process, key custody,
  backup and rotation. Until this is signed off, MFA is available but **not
  forcibly enabled** on all preexisting staff users.
- Never deploy a default/test `MFA_ENCRYPTION_KEY` to production. The
  Playwright test environment uses an intentionally disposable key only.
